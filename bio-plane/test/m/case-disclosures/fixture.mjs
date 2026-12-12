/* case-disclosures over the modules it uses, each the real one (record-core, membership, promotion, provenance,
   attestation, capture, sources, extraction's tables, content, entities, events, lines, money, people, inquiry, strength,
   contradiction), on a real SQLite
   database (node:sqlite) standing in for a Durable Object's storage. Copied from case-authoring's fixture without
   `caseAuthoringOf` (N529, K1333) and without the modules case-disclosures does not use: what `case-authoring` would
   hand a service (`prepared`, `memberRoles`) the test builds as case-authoring R4 and R5 do. What a later module fills
   is a stand-in the test controls: the run gate `ai-runs` registers with contradiction (its R13; `runs`), and, unless
   a test asks for the real one, `case-import`'s reads (`importsStandIn`); the real one's checker is scripted at
   case-checker's R1 and its re-evaluation listener answered. `case-carriage`'s `photoMarks` (its R10; T37, N757) is a
   stand-in the test controls (`marksStandIn`): every capture is no photo unless a test marks it one, and (T39, N806) its
   `documentCopy` (its R16) answers every capture `public` (carried as captured) unless a test states another; with `realCarriage`
   (T38) the real `case-carriage` is composed on this host instead (`w.carriage`), its photo's original read from an
   evidence store stand-in keyed by digest (`w.evidence`), its copy held in a bucket stand-in, and `image-cover`'s
   `coverAreas` a stand-in the test scripts (`w.cover`), so its R10–R14 answer as they do; (T39) its member documents'
   copies (R15, R16) are derived by `copyBatch` over provenance R62 on this host, `doc-clean`'s `cleanDocument` a
   stand-in answering `clean` unless a test scripts its answer (`w.clean.answer`). (T41) `bias`'s `statementInForce` (its
   R49) is a stand-in the test controls (`lensStandIn`, `w.lens`): the statements in force, per scope, and every ask; it
   is bound to `inquiry` (its R61 asks it) and handed to case-disclosures (R30). `people` is handed a stand-in for `duties` (a person's
   duties are no read of this module's), and `entities` is built on the host directly, not reached through inquiry's
   instance (K1619). (T51; R33) `retrieval`'s `zone` (its R69) is a stand-in the test controls (`w.team.zone`, a Pacific zone
   unless a test sets another or null): the zone a photo's day is read in. Every test drives `case-disclosures` at its interface: its services, its renderers, its exports. */
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { provenanceOf } from "../../../src/provenance/index.mjs";
import { attestationOf } from "../../../src/attestation/index.mjs";
import { extractionOf } from "../../../src/extraction/index.mjs";
import { contentOf } from "../../../src/content/index.mjs";
import { inquiryOf, legCapped } from "../../../src/inquiry/index.mjs";
import { strengthOf } from "../../../src/strength/index.mjs";
import { contradictionOf } from "../../../src/contradiction/index.mjs";
import { captureOf } from "../../../src/capture/index.mjs";
import { sourcesOf } from "../../../src/sources/index.mjs";
import { parseImportedFindingRef, importedFindingRef } from "../../../src/inquiry-grammar/index.mjs";
import { parseFrontmatter } from "../../../src/record-grammar/index.mjs";
import { caseImportOf } from "../../../src/case-import/index.mjs";
import { entitiesOf } from "../../../src/entities/index.mjs";
import { eventsOf } from "../../../src/events/index.mjs";
import { linesOf } from "../../../src/lines/index.mjs";
import { moneyOf } from "../../../src/money/index.mjs";
import { peopleOf } from "../../../src/people/index.mjs";
import { caseDisclosuresOf } from "../../../src/case-disclosures/index.mjs";
import { caseCarriageOf, OBSCURED_LABEL, PUBLISHED_LABEL, COPY_CLEANED_LABEL } from "../../../src/case-carriage/index.mjs";
import { noSelection } from "../retrieval/fixtures.mjs";
import { importedWorld } from "../case-import/fixtures.mjs";

/** @import { Row, SqlValue } from "../../../src/record-core/index.mjs" */
/** @import { FrontMap } from "../../../src/record-grammar/frontmatter.mjs" */
/** @import { DisclosuresFactoryDeps, InForceRead, Prepared, MemberRole } from "../../../src/case-disclosures/index.mjs" */
/** @import { FlagsRead } from "../../../src/case-disclosures/accepted.mjs" */
/** @import { CaseCarriage } from "../../../src/case-carriage/index.mjs" */

/* ---- the kinds this file builds and answers ---- */

/** A column's value as a row read answers it: undefined for a column the row does not hold. @typedef {SqlValue | undefined} Cell */
/** A value node:sqlite binds to a statement's parameter. @typedef {null | number | bigint | string | Uint8Array} Bindable */
/** A row a statement answers, read column by column. @typedef {{readonly [column: string]: string | number | bigint | null}} FixtureRow */
/** The storage a test world stands in for a Durable Object's: an in-memory SQLite database, its SQL and its transaction.
 *  @typedef {{db: DatabaseSync, sql: {exec(q: string, ...args: unknown[]): FixtureRow[]}, transactionSync<T>(fn: () => T): T}} FixtureStorage */
/** What `world` is handed. @typedef {{group?: string, deps?: DisclosuresFactoryDeps, realImports?: boolean, realCarriage?: boolean}} WorldOptions */
/** One leg of an inquiry's basis, as a test writes it: its target and the leg's other fields.
 *  @typedef {{target: string, readonly [field: string]: string | number | boolean | null}} LegSpec */
/** An inquiry document's options. @typedef {{state?: string, lines?: readonly string[], severed?: readonly string[]}} InquiryOptions */
/** One unit of an extracted-text index, as a test writes it. @typedef {{text: string, truncated?: boolean}} UnitSpec */
/** A capture a test registers. @typedef {{path: string, text: string, sha: string}} CaptureSpec */
/** What `doc` is handed beside the bundle's id and its provenance document's extra fields.
 *  @typedef {{receipt?: boolean, text?: string, indexed?: boolean, name?: string, title?: string}} DocOptions */
/** A photo the marks stand-in holds. @typedef {{state: string, marks: readonly unknown[], copy: {sha256: string, covered: number, width: number,
 *  height: number} | null, refused: {code: string, detail: string} | null,
 *  obscured?: {copy: string, label: string, marked: boolean, kind: "photo"}}} HeldPhoto */
/** One ask of `photoMarks`. @typedef {{captureSha: Cell, viewer: unknown}} MarksAsk */
/** What the marks stand-in's `photo` is handed. @typedef {{state?: string, marks?: readonly unknown[] | null, copy?: string | null,
 *  refused?: string | null}} PhotoSpec */
/** `case-carriage`'s `photoMarks` and `documentCopy` at their ruled interface, a stand-in the test controls.
 *  @typedef {{read: ((ask: MarksAsk) => unknown) | null, copyRead: ((captureSha: Cell) => unknown) | null, copyAsked: Cell[],
 *    document(captureSha: string, a: unknown): void, documentCopy(captureSha: Cell): unknown, answer(captureSha: string, a: unknown): void,
 *    asked: MarksAsk[], photo(captureSha: string, spec?: PhotoSpec): void, photoMarks(ask: MarksAsk): unknown}} MarksStandIn */
/** One ask of `statementInForce`. @typedef {{statement?: unknown, scope?: unknown, viewer?: unknown}} LensAsk */
/** `bias.statementInForce` at its ruled interface, a stand-in the test controls.
 *  @typedef {{inForce: Set<unknown>, byScope: Map<unknown, Set<unknown>>, read: ((ask: LensAsk) => InForceRead) | null, asked: LensAsk[],
 *    statementInForce(ask?: LensAsk): InForceRead, biasManifest(): {ok: boolean, in_force: boolean}}} LensStandIn */
/** An imported edition's finding, as a test states it. @typedef {{finding?: string, result?: string, pair?: unknown}} FindingHeld */
/** An imported edition the imports stand-in holds. @typedef {{edition: number, group: string, case: string, manifest_sha: string,
 *  findings: readonly FindingHeld[]}} EditionHeld */
/** An acceptance the imports stand-in holds. @typedef {{by: string, at: string, reason: string, checked: string, gaps: unknown,
 *  readonly [field: string]: unknown}} AcceptanceHeld */
/** An open flag the imports stand-in holds. @typedef {{import: string, edition: number, open: boolean, finding: string | null, at: string,
 *  flag: string, issue: string}} FlagHeld */
/** What a test hands `flag`. @typedef {{flag: string, issue: string, finding?: string | null, at?: string}} FlagSpec */
/** One import and edition asked. @typedef {{import: string, edition: number}} EditionAsk */

/** A provider's answer, or a value past its stated kind, read as it is: its kind left unstated until the provider takes
 *  what this file hands it (ARCH: a conversion leaves unstated what a provider cannot yet take). @param v */
const unstated = (v) => v;

/* the refusals of two providers' reads, as their real code answers them: retrieval's `selectionResolve` over an empty store, and
   case-import's `importedCase` for an import that holds no such edition (taken from the providers' published fixtures) */
const NO_SELECTION = noSelection();
const REAL_IMPORTS = (await importedWorld()).ci;

/** @param {string | Uint8Array} s @returns {string} */
export const sha = (s) => createHash("sha256").update(typeof s === "string" ? Buffer.from(s, "utf8") : s).digest("hex");
/** @param {unknown} v @returns {Bindable} */
const bind = (v) => (v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : /** @type {Bindable} node:sqlite judges it */ (v));

/** @returns {FixtureStorage} */
export function storage() {
  const db = new DatabaseSync(":memory:");
  let n = 0;
  const sql = {
    /** @param {string} q @param {...unknown} args @returns {FixtureRow[]} */
    exec(q, ...args) {
      const st = db.prepare(q);
      return st.columns().length
        ? /** @type {FixtureRow[]} the tables these tests build hold no blob */ (st.all(...args.map(bind)).map((r) => ({ ...r })))
        : (st.run(...args.map(bind)), []);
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

/** @param {string} id @returns {string} */
export const V = (id) => `member:${id}`;
export const NOW = "2026-09-28T01:00:00Z";
export const T0 = "2026-09-27T00:00:00Z";
export const ADMIN = "class:admin";

/** `deps` replaces any dependency the module is handed (a scripted one, or one that throws); `realImports` composes
 *  the real `case-import` in place of the stand-in.
 *  @param {WorldOptions} [options] */
export function world({ group = "test-group", deps = {}, realImports = false, realCarriage = false } = {}) {
  const st = storage();
  const host = { storage: st };
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const t of bare.split(";")) if (t.trim()) st.db.exec(t);
  /* The columns inquiry writes on record-core's `bundles` (its R40), which the store's additive list creates today. */
  for (const c of ["inquiry_basis_count INTEGER", "inquiry_subject_entity TEXT", "inquiry_superseded_by TEXT"])
    st.db.exec(`ALTER TABLE bundles ADD COLUMN ${c}`);
  const clock = { now: NOW };
  const record = recordOf(host, { evidence: null, evidencePrefix: "bio/captures/" });
  record.migrate();
  const membership = membershipOf(host, { record });
  membership.migrate();
  const prov = provenanceOf(host, { record, membership, now: () => clock.now });
  prov.migrate();
  const attestation = attestationOf(host, { record, provenance: prov });
  /* T42-23b (K2643): what `sources`' reads reach is built here, before any test's snapshot, as the plane builds it at
     boot, so a test measuring what case-disclosures writes or creates (R7's "no new table") measures it alone.
     Capture is this host's one instance (`captureOf`), the one the doorbell `sources` asks for pulled knocks
     (`doorbellOf`) is built over, and acquisition's one instance for this host (its tables), which capture makes when
     first reached (a repeat `captureOf` reaches it), is reached here. T43-22 (K2710): the doorbell's one instance for
     this host, which `sources` reaches on its first read of pulled knocks (`doorbellOf(ctx)`), is reached here too,
     through `sources` (doorbell is no module case-disclosures uses), so its tables (`inbox` among them, doorbell R25),
     which capture no longer creates (capture R58, R87; N849), exist before any knock is inserted (`knocked`) and
     before any snapshot: a capture no knock was pulled into has no source, and the read writes nothing. */
  const capture = captureOf(host, { record, env: { INSTANCE_NAME: "test", VERSION: "0.0.0" }, provenance: prov, attestation });
  capture.migrate();
  const acquisition = capture.acquisition;
  const sources = sourcesOf(host, { record, membership, now: () => Date.parse(clock.now) });
  const unsourced = sources.sourceOf({ captureSha: "0".repeat(64), viewer: "admin" });
  if (unsourced.ok !== false) throw new Error(`fixture: a capture no knock was pulled into answered a source`);
  if (!st.sql.exec(`SELECT name FROM sqlite_master WHERE type='table' AND name='inbox'`).length)
    throw new Error("fixture: the doorbell's tables were not built through sources");
  const ex = extractionOf(host, { record, membership, calibration: { onCalibration() { return { ok: true }; } } });
  ex.migrate();
  const exProvider = unstated({
    readingOf: () => null, unitsOf: () => ({ units: [], state: null }), capturesReadFor: () => [], onReading: () => ({ ok: true }),
  });
  const content = contentOf(host, { record, membership, provenance: prov, extraction: exProvider, now: () => clock.now });
  content.migrate();
  /* the record of people (layer 5), each the real module on this host: the registry, the world's events, the lines
     between entities, money facts and people, migrated here */
  const entities = entitiesOf(host, { record, membership, provenance: prov });
  entities.migrate();
  const events = eventsOf(host, { record, membership, content, extraction: exProvider, provenance: prov, entities, readHooks: {},
                                  now: () => clock.now });
  events.migrate();
  const lines = linesOf(host, { record, provenance: prov, content, entities: unstated(entities), events, now: () => clock.now });
  lines.migrate();
  const money = moneyOf(host, { record, membership, entities: unstated(entities), provenance: prov, events: unstated(events), lines, now: () => clock.now });
  money.migrate();
  /* the duties stand-in left unstated: people states its `duties` as duties' whole `Duties` class, which no stand-in
     can be; waits on people */
  const people = peopleOf(host, { record, membership, entities, provenance: prov, content, sources, events, lines, money,
                                  duties: unstated({ dutiesOf: () => ({ ok: true, duties: [] }) }), now: () => clock.now });
  people.migrate();
  const retrieval = unstated({ selectionResolve: (args) => NO_SELECTION.selectionResolve(args) });
  const inquiry = inquiryOf(host, { record, membership, content, retrieval, provenance: prov, entities, now: () => clock.now });
  inquiry.migrate();
  const lens = lensStandIn();
  inquiry.bindBias(unstated(lens));
  const promotion = inquiry.promotion;
  unstated(promotion).registerFact("producingGroup", "instance-setup", () => group);
  inquiry.connections.migrate();
  const strength = strengthOf(host, { record, membership,
    inquiry: { basisFor: (id, o) => inquiry.basisFor(id, o), earned: (e, t) => inquiry.earned(e, t), legCapped,
               subjectEntityOf: (id) => inquiry.subjectEntityOf(id) },
    producingGroup: () => group, now: () => clock.now });
  /* basis-versions (layer 6) is not a module case-disclosures uses: strength and contradiction each reach its one
     instance on this host themselves, and the fixture creates its tables through that instance. */
  unstated(strength.versions).migrate();
  const contradiction = contradictionOf(host, { record, extraction: ex, membership, promotion, now: () => clock.now });
  contradiction.migrate();
  /** @type {Map<string, {status: string, principal: string}>} */
  const runs = new Map(/** @type {[string, {status: string, principal: string}][]} none yet */ ([]));
  contradiction.registerRunGate("test", unstated((/** @type {string} */ id, /** @type {unknown} */ viewer, /** @type {unknown} */ caller) => {
    const r = runs.get(id);
    if (!r) return { found: false, running: false, refusal: null };
    return { found: true, running: r.status === "running",
             refusal: caller === r.principal ? null : { ok: false, reason: "AI_RUN_NOT_PRINCIPAL", code: "AI_RUN_NOT_PRINCIPAL" } };
  }));
  /* `case-import`: the real one composed on this host (it fills accepted-work's registration itself), its checker
     scripted at case-checker's R1 (`w.checks`); else the stand-in, registered with accepted-work's one instance. */
  /** @type {{group: string, case: string, edition: number, findings: object[]}} */
  const checks = { group: "other-group", case: "CASE-2026-0900", edition: 1, findings: [] };
  /* `strength.acceptedWork` left unstated: strength states it as its read alone (`AcceptedWorkDep`), not accepted-work's
     instance it is, whose registration case-import takes; waits on strength */
  const imports = realImports
    ? caseImportOf(host, { record, membership, strength, acceptedWork: unstated(strength.acceptedWork),
                           reevaluation: { acceptanceWithdrawn: () => ({ ok: true, told: true, dependents: 0 }),
                                           citedCaseMoved: () => ({ ok: true, told: true, dependents: 0 }) },
                           checkCaseFile: async () => ({ format: "bio-case-file/1", case: checks.case, edition: checks.edition,
                             group: checks.group, checker: { grading_versions: ["bio-grading/1"], checks_version: "1.57.0" },
                             integrity: { departures: [] }, signatures: { case: { verified: true } },
                             publication_checks: { findings: [] }, complete_edition: { equal: true },
                             statement: "Recreating shows the case intact and consistent, not true.",
                             findings: checks.findings.map((f) => ({ role: "load_bearing", result: "recreated", missing: [],
                                                                     differs: [], bar_met: "not_asked", ...f })) }),
                           now: () => Date.parse(clock.now) })
    : importsStandIn();
  if (!realImports) unstated(strength.acceptedWork).registerAcceptedWork("case-import", imports.registration);
  const marks = marksStandIn();
  /* T38: the real case-carriage (its R10–R14), over an evidence store and a bucket stand-in and a scripted cover */
  /** @type {Map<string, Uint8Array>} */
  const evidence = new Map(/** @type {[string, Uint8Array][]} none yet */ ([]));
  /** @type {Map<string, Uint8Array>} */
  const bucket = new Map(/** @type {[string, Uint8Array][]} none yet */ ([]));
  /** @type {{refuse: string | null, calls: unknown[]}} */
  const cover = { refuse: null, calls: [] };
  /** @type {{answer: ((bytes: unknown) => unknown) | null}} */
  const clean = { answer: null };
  /** @type {CaseCarriage | null} */
  let carriage = null;
  if (realCarriage) {
    unstated(record).evidenceStore = () => ({
      head: async (/** @type {unknown} */ d) => (evidence.has(String(d)) ? { size: (/** @type {Uint8Array} held, by has() */ (evidence.get(String(d)))).length } : null),
      get: async (/** @type {unknown} */ d) => (evidence.has(String(d)) ? { arrayBuffer: async () => Uint8Array.from(/** @type {Uint8Array} held, by has() */ (evidence.get(String(d)))).buffer } : null),
      put: async () => null });
    /* the bucket stand-in answers `get` too, which case-carriage's stated bucket does not name */
    const held = { put: async (/** @type {string} */ k, /** @type {Uint8Array} */ b) => { bucket.set(k, b); return {}; },
                   get: async (/** @type {string} */ k) => bucket.get(k) ?? null };
    carriage = caseCarriageOf(host, { record, membership, promotion, provenance: prov, now: () => clock.now, store: "bio",
      clean: unstated(async (/** @type {unknown} */ bytes) => (clean.answer ? clean.answer(bytes) : { ok: true, clean: true, format: "text" })),
      bucket: held,
      cover: unstated(async (/** @type {Uint8Array} */ bytes, /** @type {{areas: readonly unknown[]}} */ { areas }) => {
        cover.calls.push(areas);
        if (cover.refuse) return { ok: false, code: cover.refuse, detail: `refused: ${cover.refuse}` };
        return { ok: true, bytes: Uint8Array.from([...bytes, areas.length]), covered: areas.length, width: 8, height: 8 };
      }) });
  }
  /** @type {{zone: string | null}} */
  const team = { zone: "America/Los_Angeles" };
  let n = 0;
  /* `caseImport` handed on unstated: the stand-in answers an imported edition as this module reads it, not case-import's
     whole `ImportedCaseAnswer` (`EditionInFull`), and its acceptances as written, not `AcceptanceFor` */
  const w = {
    /* `content` is the helper below (it was always the helper: the module is not answered on the world) */
    team, lens, marks, carriage, evidence, bucket, cover, clean, imports, checks, st, host, record, membership, promotion, prov, inquiry, strength, contradiction, runs, clock,
    capture, acquisition, sources, attestation, extraction: ex, entities, events, lines, money, people,
    /** @param {string} q @param {...unknown} a @returns {FixtureRow | null} */
    row: (q, ...a) => st.sql.exec(q, ...a)[0] ?? null,
    /** @param {string} q @param {...unknown} a @returns {FixtureRow[]} */
    rows: (q, ...a) => st.sql.exec(q, ...a),
    /** @returns {{[table: string]: string}} */
    snapshot() {
      /** @type {{[table: string]: string}} */
      const out = {};
      for (const { name } of st.sql.exec(`SELECT name FROM sqlite_master WHERE type='table' ORDER BY name`))
        out[/** @type {string} a table's name */ (name)] = JSON.stringify(st.sql.exec(`SELECT * FROM "${name}"`));
      return out;
    },
    cd: caseDisclosuresOf(host, { record, inquiry, strength, contradiction, provenance: prov, attestation, capture,
      sources, extraction: ex, promotion: unstated(promotion), caseImport: unstated(imports), entities, events: unstated(events), lines, money, people,
      membership, caseCarriage: carriage || marks, bias: lens, retrieval: { zone: () => team.zone }, now: () => clock.now, ...deps }),
    /** @param {string} id @returns {string | null} */
    head: (id) => record.head(id)?.bundleSha ?? null,
    /** @param {unknown} text @returns {FrontMap} */
    fm: (text) => parseFrontmatter(String(text || "")).data || {},
    /** @param {string} id @returns {void} */
    member(id) {
      st.sql.exec(`INSERT INTO members (member_id, cover, handle, role, status, capabilities, created, updated)
                   VALUES (?, ?, ?, 'member', 'active', '["contribute","publish"]', 't', 't')`, id, `Cover ${id}`, `h_${id}`);
    },
    /** A whole extracted-text index for `captureSha` (extraction R36's `unitsOf` reads it), one unit per entry of
     *  `units` (`{text, truncated?}`), or with `state` other than whole.
     *  @param {string} captureSha @param {string} bundleId @param {readonly UnitSpec[]} [units] @param {string} [state]
     *  @returns {void} */
    indexText(captureSha, bundleId, units = [{ text: `the text of ${bundleId}` }], state = "whole") {
      st.sql.exec(`INSERT OR REPLACE INTO capture_text_state (capture_sha, bundle_id, state, offered, written, over_bound,
                   unaddressable, truncated, skipped_named, chain_kind, at) VALUES (?,?,?,?,?,0,0,?,0,'text',?)`,
                  captureSha, bundleId, state, units.length, units.length, units.filter((u) => u.truncated).length, T0);
      units.forEach((u, i) => st.sql.exec(`INSERT OR REPLACE INTO capture_text (capture_sha, bundle_id, extent_kind, extent,
                   ref, seq, text, truncated, chain_kind) VALUES (?,?,'doc-para',?,?,?,?,?,'text')`,
                  captureSha, bundleId, JSON.stringify({ kind: "doc-para", para: i + 1 }), `paragraph ${i + 1}`, i, u.text,
                  u.truncated ? 1 : 0));
    },
    /** An information bundle registering one capture whose provenance document carries `extra`; its text indexed
     *  whole unless `indexed: false`; fetched `direct` by this instance unless `receipt: false` (a Grade B capture,
     *  provenance R13, R24); registered at `snapshots/<name>` (a `.png` name makes it a photo to the real case-carriage,
     *  its bytes put in the evidence store). Answers the capture's sha.
     *  @param {string} id @param {object} [extra] @param {DocOptions} [options] @returns {string} */
    doc(id, extra = {}, { receipt = false, text = `bytes of ${id}`, indexed = true, name = "c0.txt", title = `Document ${id}` } = {}) {
      const c = { path: `snapshots/${name}`, text, sha: sha(text) };
      const r = promotion.promote({ bundleId: id, base: null, snapKey: `k${++n}`, author: V("alice"),
        files: [{ path: "bundle.md", text: infoMd(id, title) }, { path: c.path, text: c.text },
                { path: "data/provenance.json", text: JSON.stringify({ documents: [{ ...provDoc(c), ...extra }] }) }],
        meta: { object_type: "information" },
        register: [{ sha256: c.sha, path: c.path, encoding: "utf8", bytes: Buffer.byteLength(c.text) }] });
      if (!r.ok) throw new Error(`fixture doc refused: ${JSON.stringify(r).slice(0, 400)}`);
      if (indexed) w.indexText(c.sha, id);
      evidence.set(c.sha, Buffer.from(c.text, "utf8"));
      if (receipt) prov.recordReceipt({ address: `https://example.org/${id}`, addressNorm: `example.org/${id}`,
                                        captureSha: c.sha, retrieved: T0, via: "direct" });
      return c.sha;
    },
    /** An information bundle registering `count` captures of one source (G47: the same `ref` on `n` materials), each with
     *  its own bytes, its text indexed whole, registered at its own instant (`registered` = `at(i)`), so each capture's
     *  attestation lines are its own. Answers the captures' shas in order.
     *  @param {string} id @param {number} count @param {{ext?: string, at?: (i: number) => string}} [options] @returns {string[]} */
    captures(id, count, { ext = "txt", at = (i) => `2026-09-27T${String(1 + (i % 20)).padStart(2, "0")}:${String(i % 60).padStart(2, "0")}:00Z` } = {}) {
      const cs = Array.from({ length: count }, (_, i) => { const text = `bytes ${i} of ${id}`; return { path: `snapshots/c${i}.${ext}`, text, sha: sha(text) }; });
      const r = promotion.promote({ bundleId: id, base: null, snapKey: `k${++n}`, author: V("alice"),
        files: [{ path: "bundle.md", text: infoMd(id) }, ...cs.map((c) => ({ path: c.path, text: c.text })),
                { path: "data/provenance.json", text: JSON.stringify({ documents: cs.map((c) => provDoc(c)) }) }],
        meta: { object_type: "information" },
        register: cs.map((c) => ({ sha256: c.sha, path: c.path, encoding: "utf8", bytes: Buffer.byteLength(c.text) })) });
      if (!r.ok) throw new Error(`fixture captures refused: ${JSON.stringify(r).slice(0, 400)}`);
      cs.forEach((c, i) => {
        w.indexText(c.sha, id);
        evidence.set(c.sha, Buffer.from(c.text, "utf8"));
        st.sql.exec(`UPDATE register SET registered=? WHERE capture_sha=?`, at(i), c.sha);
      });
      return cs.map((c) => c.sha);
    },
    /** A content row over `capture` in `bundle` (content R45's read contract).
     *  @param {string} id @param {string} capture @param {string} bundle @param {string} [ref] @param {string} [extent]
     *  @returns {void} */
    content(id, capture, bundle, ref = `the page of ${bundle}`, extent = "{}") {
      st.sql.exec(`INSERT INTO content (content_id, capture_sha, bundle_id, extent_kind, extent, ref, minted_by, at, stale)
                   VALUES (?, ?, ?, 'pdf-page', ?, ?, 'plane', '2026-01-01', 0)`, id, capture, bundle, extent, ref);
    },
    /** An inquiry whose basis is `legs` (each `{target, …leg fields}`), concluded in its own bytes.
     *  @param {string} id @param {readonly LegSpec[]} legs @param {InquiryOptions} [options] */
    finding(id, legs, { state = "concluded", lines = [], severed = [] } = {}) {
      const head = record.head(id);
      const r = promotion.promote({ bundleId: id, base: head ? head.bundleSha : null, snapKey: `k${++n}`,
        author: V("alice"), files: [{ path: "bundle.md", text: inqMd(id, legs, { state, lines, severed }) }],
        meta: { object_type: "inquiry" } });
      if (!r.ok) throw new Error(`fixture finding refused: ${JSON.stringify(r).slice(0, 600)}`);
      return r;
    },
    /** A project owned (and so joined) by `owner`, citing `cites`.
     *  @param {string} title @param {string} owner @param {readonly string[]} [cites] @returns {string} */
    project(title, owner, cites = []) {
      const r = promotion.promote({ base: null, snapKey: `k${++n}`, author: V(owner), ownerMemberId: owner,
        files: [{ path: "bundle.md", text: projMd(title, cites) }], meta: { object_type: "project" } });
      if (!r.ok) throw new Error(`fixture project refused: ${JSON.stringify(r).slice(0, 400)}`);
      return r.bundleId;
    },
    /** case-authoring R4's `prepared`, as it would hand it: each member with its current pin.
     *  @param {readonly string[]} ids @returns {Prepared[]} */
    prepared: (ids) => ids.map((id) => ({ id, bundleSha: w.head(id) })),
    /** case-authoring R5's partition, every member load-bearing unless named in `supporting`.
     *  @param {readonly string[]} ids @param {readonly string[]} [supporting] @returns {MemberRole[]} */
    roles: (ids, supporting = []) => ids.map((id) => ({ target: id, role: supporting.includes(id) ? "supporting" : "load_bearing" })),
    /** A knock the doorbell received, already pulled into `captureSha` (doorbell R13, R18), a row of its `inbox`.
     *  @param {string} captureSha @param {{knockId?: string, received?: string, pseudonym?: string | null}} [options]
     *  @returns {string} */
    knocked(captureSha, { knockId = `KNOCK-2026-09-27-${captureSha.slice(0, 8)}`, received = T0, pseudonym = null } = {}) {
      st.sql.exec(`INSERT INTO inbox (knock_id, sha256, bytes, received, status, capture_sha, pulled_by, pulled_at,
                   pseudonym) VALUES (?, ?, 1, ?, 'pulled', ?, 'alice', ?, ?)`,
                  knockId, captureSha, received, captureSha, received, pseudonym);
      return knockId;
    },
  };
  return w;
}

/** `case-carriage.photoMarks` at its ruled interface (its R10; T37, N757), a stand-in the test controls: `photo(sha,
 *  {state, marks, copy, refused})` makes a capture a photo (unchecked unless stated; `copy` a SHA-256 or null), `answer(sha,
 *  a)` answers `a` for that capture (a refused or malformed read), `read`,
 *  when set, answers in place of the held marks (a failed or a refused read). Every other capture is no photo. `asked`
 *  lists each `{captureSha, viewer}` asked.
 *  (T47; R32) A photo answering a copy answers case-carriage R22's `obscured` object `{copy, label, marked, kind:
 *  "photo"}` with it, as that module will.
 *  `documentCopy(captureSha)` at its ruled interface (its R16; T39, N806): `document(sha, a)` answers `a` (a state, or
 *  any answer; a `copy` answer with no `obscured` key gains R22's `{copy, label: COPY_CLEANED_LABEL, kind: "document"}`)
 *  for that capture, `copyRead`, when set, answers in place of the held ones; every other capture answers
 *  `public` and a photo `photo`. `copyAsked` lists each digest asked.
 *  @returns {MarksStandIn} */
export function marksStandIn() {
  /** @type {Map<Cell, HeldPhoto>} */
  const held = new Map(/** @type {[Cell, HeldPhoto][]} none yet */ ([]));
  /** @type {Map<Cell, unknown>} */
  const answers = new Map(/** @type {[Cell, unknown][]} none yet */ ([]));
  /** @type {Map<Cell, unknown>} */
  const copies = new Map(/** @type {[Cell, unknown][]} none yet */ ([]));
  /** @type {MarksStandIn} */
  const s = {
    read: null,
    copyRead: null,
    copyAsked: [],
    document(captureSha, a) {
      const c = typeof a === "string" ? { state: a, copy: null, refused: null } : a;
      /* (T47; R32) case-carriage R22: a copy's answer carries its `obscured` object, `kind` "document" */
      const e = /** @type {{state?: unknown, copy?: unknown}} an answer as the test scripts it, read where it is an object */ (c);
      copies.set(captureSha, c && e.state === "copy" && typeof e.copy === "string" && !("obscured" in /** @type {object} */ (c))
        ? { ...e, obscured: { copy: e.copy.toLowerCase(), label: COPY_CLEANED_LABEL, kind: "document" } } : c);
    },
    documentCopy(captureSha) {
      s.copyAsked.push(captureSha);
      if (s.copyRead) return s.copyRead(captureSha);
      if (copies.has(captureSha)) return copies.get(captureSha);
      return { state: held.has(captureSha) ? "photo" : "public", copy: null, refused: null };
    },
    answer(captureSha, a) { answers.set(captureSha, a); },
    asked: [],
    photo(captureSha, { state = "unchecked", marks = null, copy = null, refused = null } = {}) {
      const m = marks ?? (state === "marked" ? [{ mark: "MARK-1", areas: [{ rect: [0, 0, 8, 8], kind: "person" }], by: "alice", at: T0 }]
        : state === "nothing_to_obscure" ? [{ mark: "MARK-1", areas: [], by: "alice", at: T0 }] : []);
      held.set(captureSha, { state, marks: m,
        copy: copy ? { sha256: copy, covered: 1, width: 8, height: 8 } : null,
        refused: refused ? { code: refused, detail: `image-cover refused: ${refused}` } : null,
        /* (T47; R32) case-carriage R22: a photo answering a copy answers its `obscured` object, `kind` "photo" */
        ...(copy && !refused && state !== "unchecked"
          ? { obscured: { copy: copy.toLowerCase(), label: state === "marked" ? OBSCURED_LABEL : PUBLISHED_LABEL,
                          marked: state === "marked", kind: "photo" } } : {}) });
    },
    photoMarks({ captureSha, viewer }) {
      s.asked.push({ captureSha, viewer });
      if (s.read) return s.read({ captureSha, viewer });
      if (answers.has(captureSha)) return answers.get(captureSha);
      const p = held.get(captureSha);
      return p ? { ok: true, capture: captureSha, photo: true, ...p } : { ok: true, capture: captureSha, photo: false };
    },
  };
  return s;
}

/** `bias.statementInForce` at its ruled interface (its R49; T41), a stand-in the test controls: `inForce` the statement
 *  ids in force for every scope, unless `byScope` names a scope's own (`"instance"` or a project id); `read`, when set,
 *  answers in place of the held ones. `asked` lists each `{statement, scope, viewer}`. `biasManifest` answers no lens in
 *  force, so inquiry's R53 records none.
 *  @returns {LensStandIn} */
export function lensStandIn() {
  /** @type {LensStandIn} */
  const s = {
    inForce: new Set(/** @type {unknown[]} none yet */ ([])), byScope: new Map(/** @type {[unknown, Set<unknown>][]} none yet */ ([])), read: null, asked: [],
    statementInForce({ statement, scope = "instance", viewer = null } = {}) {
      s.asked.push({ statement, scope, viewer });
      if (s.read) return s.read({ statement, scope, viewer });
      const sc = /** @type {{type?: unknown, id?: unknown}} a scope, read where it is an object */ (scope);
      const key = scope && typeof scope === "object" ? (sc.type === "project" ? sc.id : "instance") : "instance";
      const held = s.byScope.has(key) ? /** @type {Set<unknown>} held, by has() */ (s.byScope.get(key)) : s.inForce;
      const on = held.has(statement);
      return { ok: true, statement, scope, in_force: on, kind: on ? "scrutiny" : null, text: on ? `the text of ${statement}` : null };
    },
    biasManifest: () => ({ ok: true, in_force: false }),
  };
  return s;
}

/** `case-import` at its ruled interface (its R4, R9, R16), a stand-in the test controls: another group's imported
 *  editions, the acceptances in force and the open flags. `accept(...)` answers the ref a leg names; `flagsRead`, when
 *  set, answers `openFlagsOn` in place of the held flags (a failed or incomplete read). Copied from case-authoring's. */
export function importsStandIn() {
  /** @type {Map<string, EditionHeld>} */
  const editions = new Map(/** @type {[string, EditionHeld][]} none yet */ ([]));
  /** @type {Map<string, AcceptanceHeld>} */
  const acceptances = new Map(/** @type {[string, AcceptanceHeld][]} none yet */ ([]));
  /** @type {FlagHeld[]} */
  const flags = [];
  /** @param {...unknown} a @returns {string} */
  const key = (...a) => a.join("#");
  const s = {
    /** @type {((ask: EditionAsk) => FlagsRead) | null} */
    flagsRead: null,
    /** @param {string} imp @param {number} edition
     *  @param {{group?: string, caseId?: string, manifestSha?: string, findings?: readonly FindingHeld[]}} [spec] @returns {void} */
    edition(imp, edition, { group = "other-group", caseId = "CASE-2026-0900", manifestSha = "f".repeat(64), findings = [] } = {}) {
      editions.set(key(imp, edition), { edition, group, case: caseId, manifest_sha: manifestSha, findings });
    },
    /** @param {string} imp @param {number} edition @param {string} finding @param {object} [a] @returns {string | null} */
    accept(imp, edition, finding, a = {}) {
      acceptances.set(key(imp, edition, finding), { by: "alice", at: T0, reason: "We recreated it whole.",
        checked: "every passage", gaps: null, ...a });
      return importedFindingRef(imp, finding);
    },
    /** @param {string} imp @param {number} edition @param {string} finding @returns {void} */
    withdraw(imp, edition, finding) { acceptances.delete(key(imp, edition, finding)); },
    /** @param {string} imp @param {number} edition @param {FlagSpec} f @returns {void} */
    flag(imp, edition, f) { flags.push({ import: imp, edition, open: true, finding: null, at: T0, ...f }); },
    /** @param {string} flag @returns {void} */
    clear(flag) { for (const f of flags) if (f.flag === flag) f.open = false; },
    /** @param {EditionAsk & {finding: string}} ask @returns {AcceptanceHeld | null} */
    acceptanceOf: ({ import: imp, edition, finding }) => acceptances.get(key(imp, edition, finding)) ?? null,
    /** @param {EditionAsk} ask @returns {FlagsRead} */
    openFlagsOn: ({ import: imp, edition }) => (s.flagsRead ? s.flagsRead({ import: imp, edition })
      : { ok: true, complete: true, flags: flags.filter((f) => f.open && f.import === imp && f.edition === edition)
          .map(({ flag, finding, issue, at }) => ({ flag, finding, issue, at })) }),
    /** @param {EditionAsk & {viewer?: unknown}} ask */
    importedCase: ({ import: imp, edition }) => {
      const e = editions.get(key(imp, edition));
      return e ? { ok: true, import: imp, group: e.group, case: e.case, editions: [{ edition: e.edition }],
                   edition: { edition: e.edition, manifest_sha: e.manifest_sha, findings: e.findings } }
               : REAL_IMPORTS.importedCase({ import: imp, edition, viewer: V("alice") });
    },
    registration: {
    /** @param {{ref: string, edition: number}} ask */
    finding: ({ ref, edition }) => {
      const p = parseImportedFindingRef(ref);
      const e = p && editions.get(key(p.import, edition));
      if (!p || !e) return null;
      /** @type {{result?: string, pair?: unknown}} */
      const f = e.findings.find((x) => x.finding === p.finding) || {};
      return { ref, import: p.import, group: e.group, case: e.case, edition, finding: p.finding,
               manifest_sha: e.manifest_sha, result: f.result ?? null, pair: f.pair ?? null,
               acceptance: acceptances.get(key(p.import, edition, p.finding)) ?? null };
    },
    /** @param {{ref: string, edition: number}} ask */
    openFlags: ({ ref, edition }) => {
      const p = parseImportedFindingRef(ref);
      return { complete: true, flags: flags.filter((f) => p && f.open && f.import === p.import && f.edition === edition) };
    },
    withdrawals: () => ({ withdrawals: [], cursor: null }),
    },
  };
  return s;
}

/** @param {string} id @param {string} [title] @returns {string} */
export function infoMd(id, title = `Document ${id}`) {
  return ["---", `id: ${id}`, "object_type: information", "schema: information@1", `title: ${JSON.stringify(title)}`,
          "current_state: collected", "prior_state: null", `created: "${T0}"`,
          `last_updated: "${T0}"`, "references: []", "state_history: []", "criticality: supporting",
          "---", "", "## Summary", "", "A document.", ""].join("\n");
}

/** An inquiry document: `legs` its basis (each cited by a confirmed `cites` reference); concluded in its own bytes.
 *  @param {string} id @param {readonly LegSpec[]} [legs] @param {InquiryOptions} [options] @returns {string} */
export function inqMd(id, legs = [], { state = "concluded", lines = [], severed = [] } = {}) {
  /** @param {unknown} v @returns {string} */
  const val = (v) => (typeof v === "number" ? String(v) : `${v}`);
  /* a leg on another group's finding is not a reference (inquiry-grammar R11) */
  const refs = [...new Set(legs.map((l) => l.target).filter((t) => !String(t).startsWith("imported:")))];
  return ["---", `id: ${id}`, "object_type: inquiry", "schema: inquiry@1", `title: "Question ${id}"`,
    `current_state: ${state}`, "prior_state: open", `created: "${T0}"`, `last_updated: "${T0}"`, "surfaced_by: human",
    ...(refs.length ? ["references:", ...refs.flatMap((t) => ["  - rel: cites", `    target: ${t}`,
                                                              `    status: ${severed.includes(t) ? "severed" : "confirmed"}`, '    note: ""'])] : ["references: []"]),
    "state_history: []",
    ...(legs.length ? ["basis:", ...legs.flatMap((l) => Object.entries({ role: "supports", ...l })
      .sort(([a], [b]) => (a === "target" ? -1 : b === "target" ? 1 : 0))
      .map(([k, v], i) => `${i ? "    " : "  - "}${k}: ${val(v)}`))] : []),
    ...(state === "concluded" ? [`conclusion: "the award followed the minutes"`, `falsifier: "a later amendment"`] : []),
    ...lines, "---", "", "## Question", "", `Was ${id} answered?`, "", "## Session Log", ""].join("\n");
}

/** @param {string} title @param {readonly string[]} [cites] @returns {string} */
export function projMd(title, cites = []) {
  return ["---", "object_type: project", "schema: project@1", `title: "${title}"`, "current_state: forming",
          "prior_state: null", `created: "${T0}"`, `last_updated: "${T0}"`,
          ...(cites.length ? ["references:", ...cites.flatMap((t) => ["  - rel: cites", `    target: ${t}`,
                                                                       "    status: confirmed", '    note: ""'])]
                           : ["references: []"]),
          "state_history: []", "---", "", "## Objective", "", "Find out.", "", "## Session Log", ""].join("\n");
}

/** @param {CaptureSpec} c */
export function provDoc(c) {
  return {
    file: c.path, locator: `https://example.org/${c.path}`, retrieved: T0,
    authority: "the publisher", authority_state: "determined", authority_basis: "named on the document",
    capture: { method: "acquire", grade: "B", actor_class: "session", sha256: c.sha, encoding: "utf8",
               bytes: Buffer.byteLength(c.text) },
    origin: { kind: "named_request" },
  };
}
