/* strength over record-core and membership (the real ones) on a real SQLite database (node:sqlite) standing in for a
   Durable Object's storage, with provenance's `register` and `captured_locators` (its R48 read contract) created from
   its own schema. What it reads from `leg-earning` and `inquiry` (the earned registry, the cap, the basis and the
   subject) and `basis-versions` are providers the test controls, in the shapes of those modules' Provides (leg-earning
   R1, R2, R4; inquiry R13; basis-versions R11, and the version rows and legs), as
   `strengthOf`'s `deps` take them; so are the registrations it makes with `promotion` (its R39, `registerStep`) and
   `retrieval` (its R62, `registerField`), which record what was registered, and `w.promote` runs the registered
   projection as promotion does, inside one transaction. Every test drives the module at its interface. */
import { DatabaseSync } from "node:sqlite";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { PROVENANCE_SCHEMA } from "../../../src/provenance/index.mjs";
import { strengthOf, GRADE_RANK } from "../../../src/strength/index.mjs";
import { factUnavailable } from "../promotion/fixtures.mjs";
import { readFactOf, readFactNotFound } from "../money/fixtures.mjs";
/** @import { LegEarningHost, LegCap } from "../../../src/leg-earning/index.mjs" */
/** @import { EarnedEntry, EarnedRead, DerivationRead, DueRead, TriggerRead } from "../../../src/strength/index.mjs" */

/** A value node:sqlite stores or reads back. @typedef {null | number | bigint | string | Uint8Array} SqlCell */
/** A row as the stand-in storage answers it, column by column (a plain object): the providers' row kind, since the
 *  tables these modules make hold no BLOB column and node:sqlite hands their rows no Uint8Array.
 *  @typedef {{ readonly [column: string]: string | number | bigint | null }} FixtureRow */
/**
 * The stand-in storage's SQL: one statement run, its rows answered as an array; `undefined` is bound as null and a
 * boolean as 1 or 0.
 * @typedef {{ exec(q: string, ...args: unknown[]): FixtureRow[] }} FixtureSql
 */
/**
 * The node:sqlite stand-in for a Durable Object's storage: the database itself, its SQL, and `transactionSync`, which
 * runs `fn` inside a savepoint, rolled back when it throws; no `storage` (it is the storage itself).
 * @typedef {{ readonly db: DatabaseSync, readonly sql: FixtureSql, readonly transactionSync: <T>(fn: () => T) => T,
 *   readonly storage?: undefined }} FixtureStorage
 */
/**
 * A leg of an inquiry's projected basis as the stand-in `inquiry` holds it (inquiry R12, R16); a test may set one with
 * fewer columns.
 * @typedef {{ ord: number, target_id: string, target_type: string, role: string, grade?: string | null,
 *   grade_axis?: string | null, grade_source?: string | null, note?: null, at?: null, ground?: string | null }} FixtureLeg
 */
/**
 * A leg as a test writes it for `w.inquiry` or `w.version`: `edition` the edition of another group's finding it names.
 * @typedef {{ target: string, role?: string | null | undefined, grade?: string | null | undefined, axis?: string | null | undefined,
 *   source?: string | null | undefined, ground?: string | null | undefined, edition?: unknown }} LegInput
 */
/** A capture ceiling the stand-in registry holds for a document (leg-earning R1), with what else a test notes on it. @typedef {EarnedEntry & { readonly [member: string]: unknown }} Ceiling */
/**
 * A calculation's grade facts as the stand-in `calculations` holds them (its R9), seen only by `viewers` when given.
 * @typedef {{ accepted?: boolean, capture: { readonly grade?: string | null, readonly why?: string },
 *   inputs?: ReadonlyArray<{ readonly [member: string]: unknown }>, method?: { readonly [member: string]: unknown },
 *   viewers?: string[] }} CalcSpec
 */
/**
 * An occurrence the stand-in `duties` answers (its R9), with what else a test notes on it and on its derivation, due
 * and trigger.
 * @typedef {{ readonly [member: string]: unknown, readonly key?: unknown, readonly state?: unknown,
 *   readonly derivation?: (DerivationRead & { readonly [member: string]: unknown }) | null,
 *   readonly due?: (DueRead & { readonly [member: string]: unknown }) | null,
 *   readonly trigger?: (TriggerRead & { readonly [member: string]: unknown }) | null }} OccurrenceSpec
 */
/**
 * A duty as the stand-in `duties` holds it (its R7, R9), seen only by `viewers` when given.
 * @typedef {{ source: { readonly kind?: string, readonly standard?: string | null }, occurrences?: ReadonlyArray<OccurrenceSpec>,
 *   viewers?: string[] }} DutySpec
 */
/**
 * An event as the stand-in `events` answers it (its R26).
 * @typedef {{ event_id: string, kind: string, when: { start: string, precision: string } | null, within: readonly string[],
 *   governing: number | null, attestations: Array<{ attestation_id: number, grade: string }>,
 *   participants: Array<{ entity_id: string | undefined, role: string | undefined }> }} EventSpec
 */
/** A line the stand-in `lines` holds (its R10): held at a set of dates, or undetermined at every date. @typedef {{ line_id: string, kind: string, from: string, to: string, at: Set<string> | "undetermined" }} LineSpec */
/** A person's cluster as the stand-in `people` answers it (its R5). @typedef {{ state: string, members: string[] }} ClusterSpec */
/**
 * Another group's accepted finding as the stand-in accepted-work holds it (its R1's `finding`), seen only by `viewers`
 * when given.
 * @typedef {{ ref: string, import: string, group: unknown, case: unknown, edition: number, finding: unknown,
 *   manifest_sha: string, result: string, pair: unknown, acceptance: unknown, viewers?: ReadonlyArray<unknown> }} AcceptedSpec
 */
/** A step registered with the stand-in promotion (its R39), as `w.promote` runs it. @typedef {{ module: unknown, check?: unknown, project?: ((c: { bundleId: string, promotedType: string, head: null }) => unknown) | null }} RegisteredStep */
/** A field registered with the stand-in retrieval (its R62). @typedef {{ readonly [member: string]: unknown, module: unknown, field: unknown }} RegisteredField */
/** `world`'s options. @typedef {{ group?: string | null | undefined, now?: string | undefined }} WorldOptions */
/**
 * `w.acceptedFinding`'s options: the finding's pair, group, case, finding id, the viewers who may see it (all when
 * absent) and its acceptance.
 * @typedef {{ pair?: unknown, group?: string | undefined, caseId?: string | undefined, finding?: string | undefined,
 *   viewers?: ReadonlyArray<unknown> | undefined, acceptance?: unknown }} AcceptedOptions
 */
/**
 * `w.event`'s options: participants `[[entity, role]]`, `within` the events it sits inside, `when` a date or null.
 * @typedef {{ kind?: string | undefined, when?: string | null | undefined, participants?: ReadonlyArray<ReadonlyArray<string>> | undefined,
 *   within?: readonly string[] | undefined, captures?: readonly string[] | undefined, grade?: string | undefined }} EventOptions
 */

/** A binding as node:sqlite takes it: `undefined` as null, a boolean as 1 or 0; any other value it cannot bind is
 *  refused, as node:sqlite refuses it.
 *  @param {unknown} v @returns {SqlCell} */
const bind = (v) => {
  if (v === undefined) return null;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (v === null || typeof v === "number" || typeof v === "bigint" || typeof v === "string" || v instanceof Uint8Array) return v;
  throw new TypeError("Provided value cannot be bound to SQLite parameter");
};
/** @param {string} ddl @returns {string[]} the statements of a schema, its comment lines left out */
const statements = (ddl) => ddl.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n")
  .split(";").map((t) => t.trim()).filter(Boolean);

/** @returns {FixtureStorage} a fresh in-memory storage */
export function storage() {
  const db = new DatabaseSync(":memory:");
  let n = 0;
  /** @type {FixtureSql} */
  const sql = {
    exec(q, ...args) {
      const st = db.prepare(q);
      return st.columns().length
        ? st.all(...args.map(bind)).map((r) => /** @type {FixtureRow} the fixture's own rows, which hold no blob */ ({ ...r }))
        : (st.run(...args.map(bind)), []);
    },
  };
  return {
    db, sql,
    transactionSync(fn) {
      const sp = `sp${n++}`;
      db.exec(`SAVEPOINT ${sp}`);
      try { const r = fn(); db.exec(`RELEASE ${sp}`); return r; }
      catch (e) { db.exec(`ROLLBACK TO ${sp}`); db.exec(`RELEASE ${sp}`); throw e; }
    },
  };
}

/* The version tables as basis-versions holds them: only the columns this module reads. */
const VERSION_DDL = `
CREATE TABLE inquiry_basis_versions (bundle_id TEXT NOT NULL, name TEXT NOT NULL, ord INTEGER NOT NULL DEFAULT 0,
  description TEXT, relationship TEXT, state TEXT NOT NULL, hidden INTEGER NOT NULL DEFAULT 0, derived_from TEXT,
  kind TEXT, run TEXT, author TEXT, at TEXT, leg_count INTEGER NOT NULL, PRIMARY KEY (bundle_id, name));
CREATE TABLE event_attestations (attestation_id INTEGER PRIMARY KEY, event_id TEXT NOT NULL, capture_sha TEXT);
CREATE TABLE entities (entity_id TEXT PRIMARY KEY, kind TEXT NOT NULL);
CREATE TABLE inquiry_basis_version_legs (bundle_id TEXT NOT NULL, name TEXT NOT NULL, ord INTEGER NOT NULL,
  target_id TEXT NOT NULL, target_type TEXT NOT NULL, role TEXT NOT NULL, grade TEXT, grade_axis TEXT,
  grade_source TEXT, note TEXT, at TEXT, ground TEXT NOT NULL, PRIMARY KEY (bundle_id, name, ord));
`;

export const MACHINE = "class:member";
export const ADMIN = "admin-ann", MEMBER = "mem-bo";
/** R15 (DEC-88): an administrator's reason for the group's default bar. */
export const REASON = "Our readers check every claim against the documents themselves.";

/** One world: the store, the controlled providers, and helpers that write what they read.
 *  @param {WorldOptions} [options] */
export function world({ group = "grp-one", now = "2026-09-28T00:00:00.000Z" } = {}) {
  const st = storage();
  /** @type {LegEarningHost} */
  const host = { storage: st };
  for (const t of statements(RECORD_SCHEMA)) st.db.exec(t);
  for (const t of statements(PROVENANCE_SCHEMA)) st.db.exec(t);
  for (const t of statements(VERSION_DDL)) st.db.exec(t);
  const record = recordOf(host, { evidence: null, evidencePrefix: "bio/captures/" });
  record.migrate();
  const membership = membershipOf(host, { record });
  membership.migrate();

  /* inquiry's side: the projected legs (R16), the earned registry (R13) and `legCapped` (R14). */
  const basis = new Map(/** @type {Array<[string, FixtureLeg[]]>} */ ([]));            // inquiry id → legs
  const ceilings = new Map(/** @type {Array<[string, Ceiling]>} */ ([]));         // document id → {grade, why, undetermined_because?} (capture ceiling)
  const connection = new Map(/** @type {Array<[string, string]>} */ ([]));       // `${subject}|${doc}` → grade
  const testimony = new Map(/** @type {Array<[string, string]>} */ ([]));        // doc → grade (a member's authored observation)
  const subjects = new Map(/** @type {Array<[string, string]>} */ ([]));         // inquiry → subject entity
  /** @type {{ earned: number, limits: Array<number | null> }} */
  const calls = { earned: 0, limits: [] };
  const inquiry = {
    /** @param {string} id @param {{ limit?: number | null | undefined }} [opts]
     *  @returns {{ ok: true, bundleId: string, legs: FixtureLeg[], limit: number, truncated: boolean } | { ok: true, bundleId: string, legs: FixtureLeg[] }} */
    basisFor: (id, { limit = null } = {}) => {
      calls.limits.push(limit);
      const all = (basis.get(id) || []).map((l) => ({ ...l }));
      return typeof limit === "number" && Number.isInteger(limit) && limit > 0
        ? { ok: true, bundleId: id, legs: all.slice(0, limit), limit, truncated: all.length > limit }
        : { ok: true, bundleId: id, legs: all };
    },
    /** @param {string | null} subject @param {string[]} targets @returns {EarnedRead} */
    earned: (subject, targets) => {
      calls.earned++;
      /** @type {{ capture: { [target: string]: EarnedEntry }, connection: { [target: string]: EarnedEntry }, testimony: { [target: string]: EarnedEntry } }} */
      const out = { capture: {}, connection: {}, testimony: {} };
      for (const t of targets) {
        if (ceilings.has(t)) out.capture[t] = { mode: "ceiling", ...ceilings.get(t) };
        const c = connection.get(`${subject}|${t}`);
        if (c) out.connection[t] = { mode: "value", grade: c, why: `${t} resolves to ${subject} at ${c}` };
        const said = testimony.get(t);
        if (said !== undefined) out.testimony[t] = { mode: "value", grade: said, why: `${t} is an observation` };
      }
      return { subject_entity: subject || null, subject_known: !!subject, earned: out };
    },
    /** @param {unknown} stated @param {EarnedEntry | null | undefined} earned @param {unknown} targetId @returns {LegCap | null} */
    legCapped: (stated, earned, targetId) => {
      if (!earned || earned.mode !== "ceiling") return null;
      if (earned.grade == null) return { grade: null, why: earned.why ?? "undetermined ceiling" };
      if ((GRADE_RANK[String(stated)] ?? NaN) <= (GRADE_RANK[earned.grade] ?? NaN)) return null;
      return { grade: earned.grade, why: `ceiling ${earned.grade} for ${targetId}` };
    },
    /** @param {string} id @returns {string | null} */
    subjectEntityOf: (id) => subjects.get(id) ?? null,
    /* leg-earning R4: the legs naming a target, from the basis the test holds. */
    /** @param {string} targetId @returns {{ ok: true, targetId: string, dependents: Array<{ bundle_id: string, ord: number, status: string }> }} */
    restingOn: (targetId) => ({ ok: true, targetId, dependents: [...basis].flatMap(([id, legs]) =>
      legs.filter((l) => l.target_id === targetId).map((l) => ({ bundle_id: id, ord: l.ord, status: "confirmed" }))) }),
  };
  /* T33's layer-5 reads (R12, R36, R38), in the shapes of those modules' Provides: `calculations` R9's grade facts read
     synchronously (J1 (5)); `duties` R7, R9; `events` R26; `lines` R9, R10; `people` R5; `money` R8. */
  const calcs = new Map(/** @type {Array<[string, CalcSpec]>} */ ([]));            // CALC id → {accepted, capture: {grade, why}, inputs, method, viewers?}
  const duties = new Map(/** @type {Array<[string, DutySpec]>} */ ([]));           // DUT id → {source: {kind, standard}, occurrences: [...], viewers?}
  const events = new Map(/** @type {Array<[string, EventSpec]>} */ ([]));           // EVT id → event view
  /** @type {LineSpec[]} */
  const linesHeld = [];               // {line_id, kind, from, to, at: Set of dates held | "undetermined"}
  const clusters = new Map(/** @type {Array<[string, ClusterSpec]>} */ ([]));         // person → {state, members}
  const facts = new Map(/** @type {Array<[string, { readonly [member: string]: unknown }]>} */ ([]));            // MNY id → fact
  /** @param {{ readonly viewers?: readonly string[] | undefined }} x @param {unknown} viewer @returns {boolean} */
  const sees = (x, viewer) => !x.viewers || viewer == null || viewer === "class:daemon" || x.viewers.some((v) => v === viewer);
  /** @param {LineSpec} l @returns {{ line_id: string, kind: string, from: string, to: string }} */
  const view = (l) => ({ line_id: l.line_id, kind: l.kind, from: l.from, to: l.to });
  const upstream = {
    calculations: {
      /** @param {{ calcId: unknown, viewer: unknown }} args */
      gradeFactsOf: ({ calcId, viewer }) => {
        const c = typeof calcId === "string" ? calcs.get(calcId) : undefined;
        return c && sees(c, viewer) ? { found: true, accepted: c.accepted !== false, capture: c.capture, inputs: c.inputs || [],
                                         method: c.method || { note: null } } : { found: false }; } },
    duties: {
      /** @param {{ dutyId: string, viewer: string | null }} args */
      readDuty: ({ dutyId, viewer }) => {
        const d = duties.get(dutyId);
        return d && sees(d, viewer) ? { ok: true, found: true, duty: { duty_id: dutyId, source: d.source } } : { ok: true, found: false };
      },
      /** @param {{ dutyId: string, asOf: string, viewer: string }} args */
      occurrencesOf: ({ dutyId, asOf }) => ({ ok: true, duty_id: dutyId, as_of: asOf, occurrences: duties.get(dutyId)?.occurrences || [] }),
    },
    events: {
      /** @param {{ eventId: unknown, viewer: string }} args */
      readEvent: ({ eventId }) => {
        const event = typeof eventId === "string" ? events.get(eventId) : undefined;
        return event ? { ok: true, found: true, event } : { ok: true, found: false };
      } },
    lines: {
      /** @param {{ entity?: unknown, at?: unknown, kinds?: unknown, viewer?: unknown }} args */
      structureAt: ({ entity, at }) => {
        const mine = linesHeld.filter((l) => l.from === entity || l.to === entity);
        return { ok: true, entity, at, truncated: false,
                 held: mine.filter((l) => l.at !== "undetermined" && typeof at === "string" && l.at.has(at)).map(view),
                 undetermined: mine.filter((l) => l.at === "undetermined").map((l) => ({ line: view(l), why: "a bound is not stated" })) };
      },
      /** @param {{ entity?: unknown, kinds?: unknown, direction?: unknown, limit?: unknown, viewer?: unknown }} args */
      linesOf: ({ entity }) => ({ ok: true, lines: linesHeld.filter((l) => l.from === entity || l.to === entity) }),
    },
    people: {
      /** @param {{ entityId?: unknown, viewer?: unknown }} args */
      identityOf: ({ entityId }) => {
        const c = typeof entityId === "string" ? clusters.get(entityId) : undefined;
        return c ? { ok: true, found: true, entity_id: entityId, ...c }
                 : { ok: true, found: true, entity_id: entityId, state: "linked", members: [entityId] };
      } },
    money: {
      /** @param {{ factId?: unknown, viewer?: unknown }} args */
      readFact: ({ factId }) => (typeof factId === "string" && facts.has(factId) ? { ...readFactOf(), fact: facts.get(factId) } : readFactNotFound()) },
  };
  /* basis-versions' side: a project's CURRENT (R11). */
  const currents = new Map(/** @type {Array<[string, string]>} */ ([]));         // `${project}|${inquiry}` → version
  const versions = {
    /** @param {string} project @param {string} inq @param {unknown} viewer @returns {{ project: string, version: string } | null} */
    currentOf: (project, inq, viewer) => {
      const v = currents.get(`${project}|${inq}`);
      return v && membership.inSight(project, viewer) ? { project, version: v } : null;
    },
  };
  /* promotion's and retrieval's registrations (promotion R39, retrieval R62), as they are made. */
  /** @type {RegisteredStep[]} */
  const steps = [];
  /** @type {RegisteredField[]} */
  const fields = [];
  const promotion = {
    /* `step` stays unstated: promotion states a projection as taking a whole promotion's context (its StepContext), and
       `w.promote` hands it the members this module's projection reads, as before. */
    /** @param {unknown} module */
    registerStep: (module, step) => { steps.push({ module, ...step }); return { ok: true, module }; },
    fact: () => factUnavailable(),
  };
  const retrieval = {
    /** @param {unknown} module @param {unknown} field @param {unknown} relation */
    registerField: (module, field, relation) => {
      fields.push({ module, field, ...(typeof relation === "object" ? relation : {}) });
      return { ok: true, module, field };
    },
  };
  /* accepted-work's side (its R2; R33): `acceptedFinding` over findings the test holds by `${ref}@${edition}`, each
     optionally seen only by the viewers it lists (null, the plane's own read, sees all); `aw.mode` "absent" answers as
     with nothing registered, "throw" as a registered function that throws (unreadable). */
  const accepted = new Map(/** @type {Array<[string, AcceptedSpec]>} */ ([]));
  /** @type {{ mode: string, reads: Array<{ ref: unknown, edition: number, viewer: unknown }> }} */
  const aw = { mode: "present", reads: [] };
  const acceptedWork = {
    /** @param {{ ref: unknown, edition: number, viewer: unknown }} args */
    acceptedFinding: ({ ref, edition, viewer = null }) => {
      aw.reads.push({ ref, edition, viewer });
      if (aw.mode === "absent") return { absent: true };
      if (aw.mode === "throw") return { unreadable: true };
      const f = accepted.get(`${ref}@${edition}`);
      if (!f) return null;
      if (viewer != null && f.viewers !== undefined && !f.viewers.includes(viewer)) return null;
      const { viewers: _v, ...out } = f;
      return out;
    },
  };
  const clock = { now };
  const s = strengthOf(host, { record, membership, inquiry, versions, promotion, retrieval, acceptedWork,
                               calculations: upstream.calculations, duties: upstream.duties, events: upstream.events,
                               lines: upstream.lines, people: upstream.people, money: upstream.money,
                               producingGroup: () => group, now: () => clock.now });

  const w = {
    st, host, record, membership, s, clock, calcs, duties, events, linesHeld, clusters, facts, basis, accepted, aw, ceilings, connection, testimony, subjects, currents, calls, steps, fields,
    /** @param {string} q @param {...unknown} a @returns {FixtureRow[]} */
    rows: (q, ...a) => st.sql.exec(q, ...a),
    /** One promotion of `id` as promotion runs the registered projections (its R39): inside one transaction, which a
     *  throw after the projection (`fail`) rolls back whole. Answers what the projection answered.
     *  @param {string} id @param {string} [type] @param {{ fail?: boolean | undefined }} [options] @returns {unknown} */
    promote(id, type = "inquiry", { fail = false } = {}) {
      const step = steps.find((x) => x.module === "strength");
      try {
        return st.transactionSync(() => {
          if (!step) throw new TypeError("Cannot read properties of undefined (reading 'project')");
          if (!step.project) throw new TypeError("step.project is not a function");
          const out = step.project({ bundleId: id, promotedType: type, head: null });
          if (fail) throw new Error("a later step refused");
          return out;
        });
      } catch (e) {
        if (!fail) throw e;
        return { refused: true };
      }
    },
    /** A bundle row (record-core's `bundles`, its R37 read contract). @param {string} id @param {string} [type] @returns {void} */
    bundle(id, type = "information") {
      st.sql.exec(`INSERT INTO bundles (bundle_id,object_type,group_id,title,current_state,created,last_updated,bundle_sha)
                   VALUES (?,?,?,?,?,?,?,?)`, id, type, "g", id, "open", now, now, "x");
    },
    /** A live file (record-core's `files`), for a project's bundle.md. @param {string} id @param {string} path @param {string} text @returns {void} */
    file(id, path, text) {
      st.sql.exec(`INSERT INTO files (bundle_id,path,content,sha256,bytes) VALUES (?,?,?,?,?)`, id, path, text, "x", text.length);
    },
    /** An inquiry and its projected basis. Legs: `{target, role?, grade?, axis?, source?, ground?, edition?}`. As
     *  inquiry projects it (its R12), a leg's `target_edition` is not in the projection: with `edition` given, the
     *  inquiry's bundle.md states it on the authored `basis[ord]`, where the record holds it.
     *  @param {string} id @param {readonly LegInput[]} [legs] @param {string | null} [subject] @returns {void} */
    inquiry(id, legs = [], subject = null) {
      w.bundle(id, "inquiry");
      basis.set(id, legs.map((l, ord) => ({ ord, target_id: l.target, target_type: l.target.startsWith("INQ-") ? "inquiry" : "information",
        role: l.role ?? "supports", grade: l.grade ?? null, grade_axis: l.axis ?? null, grade_source: l.source ?? null,
        note: null, at: null, ground: l.ground ?? null })));
      if (legs.some((l) => l.edition != null))
        w.file(id, "bundle.md", "---\nbasis:\n" + legs.map((l) => `  - target: "${l.target}"\n    role: supports\n`
          + (l.edition != null ? `    target_edition: ${l.edition}\n` : "")).join("") + "---\n");
      if (subject) subjects.set(id, subject);
    },
    /** Another group's accepted finding as accepted-work answers it (its R1's `finding`), at one edition.
     *  @param {string} ref @param {number} edition @param {AcceptedOptions} [options] @returns {void} */
    acceptedFinding(ref, edition, { pair, group = "other-group", caseId = "CASE-1", finding = "INQ-2026-0500-a", viewers,
                                    acceptance = { by: "member-ann", at: now, reason: "checked", checked: "all", gaps: null } } = {}) {
      /** @type {AcceptedSpec} */
      const f = { ref, import: ref.slice(9, 73), group, case: caseId, edition, finding,
        manifest_sha: "f".repeat(64), result: "recreated", pair, acceptance };
      if (viewers) f.viewers = viewers;
      accepted.set(`${ref}@${edition}`, f);
    },
    /** A stored version of an inquiry's basis, its legs as `inquiry` (`ground` required on a version).
     *  @param {string} inq @param {string} name @param {string} state @param {readonly LegInput[]} legs
     *  @param {{ legCount?: number | undefined }} [options] @returns {void} */
    version(inq, name, state, legs, { legCount = legs.length } = {}) {
      st.sql.exec(`INSERT INTO inquiry_basis_versions (bundle_id,name,state,leg_count,description,relationship)
                   VALUES (?,?,?,?,?,?)`, inq, name, state, legCount, "d", "and");
      legs.forEach((l, ord) => st.sql.exec(
        `INSERT INTO inquiry_basis_version_legs (bundle_id,name,ord,target_id,target_type,role,grade,grade_axis,grade_source,ground)
         VALUES (?,?,?,?,?,?,?,?,?,?)`, inq, name, ord, l.target, l.target.startsWith("INQ-") ? "inquiry" : "information",
        l.role ?? "supports", l.grade ?? null, l.axis ?? null, l.source ?? null, l.ground ?? ""));
    },
    /** A registered capture in a bundle, optionally retrieved from an address (provenance R48).
     *  @param {string} sha @param {string} bundleId @param {string | null} [address] @returns {void} */
    capture(sha, bundleId, address = null) {
      st.sql.exec(`INSERT INTO register (capture_sha,bundle_id,path,encoding,bytes,registered) VALUES (?,?,?,?,?,?)`,
                  sha, bundleId, "data/x.pdf", "binary", 1, now);
      if (address)
        st.sql.exec(`INSERT INTO captured_locators (address_norm,address,capture_sha,first_retrieved,last_retrieved)
                     VALUES (?,?,?,?,?)`, address, address, sha, now, now);
    },
    /** A member's firsthand observation (provenance R28): an information bundle holding one authored capture, its
     *  register row naming the author (provenance R48), optionally retrieved from an address.
     *  @param {string} id @param {string} author @param {string} [sha] @param {string | null} [address] @returns {void} */
    observation(id, author, sha = `obs-${id}`, address = null) {
      w.bundle(id);
      st.sql.exec(`INSERT INTO register (capture_sha,bundle_id,path,encoding,bytes,registered,authored,author,observed_at)
                   VALUES (?,?,?,?,?,?,?,?,?)`, sha, id, "words.txt", "utf8", 1, now, 1, author, now);
      if (address)
        st.sql.exec(`INSERT INTO captured_locators (address_norm,address,capture_sha,first_retrieved,last_retrieved)
                     VALUES (?,?,?,?,?)`, address, address, sha, now, now);
    },
    /** An entity of a kind (entities R35's read contract). @param {string} id @param {string} kind @returns {void} */
    entity(id, kind) { st.sql.exec(`INSERT INTO entities (entity_id, kind) VALUES (?,?)`, id, kind); },
    /** An event (events R26's view) attested by captures (events R37's `event_attestations`). Participants
     *  `[[entity, role]]`; `within` the events it sits inside; `when` a date or null (placed nowhere).
     *  @param {string} id @param {EventOptions} [options] @returns {void} */
    event(id, { kind = "meeting", when = "2026-03-01", participants = [], within = [], captures = [], grade = "B" } = {}) {
      events.set(id, { event_id: id, kind, when: when ? { start: when, precision: "day" } : null, within, governing: when ? 1 : null,
                       attestations: [{ attestation_id: 1, grade }],
                       participants: participants.map(([entity_id, role]) => ({ entity_id, role })) });
      for (const sha of captures) st.sql.exec(`INSERT INTO event_attestations (event_id, capture_sha) VALUES (?,?)`, id, sha);
    },
    /** A line (lines R10): held at the given dates, or `undetermined` at every date.
     *  @param {string} line_id @param {string} kind @param {string} from @param {string} to
     *  @param {readonly string[] | "undetermined"} [at] @returns {void} */
    line(line_id, kind, from, to, at = []) { linesHeld.push({ line_id, kind, from, to, at: at === "undetermined" ? at : new Set(at) }); },
    /** A member of the group, an administrator or not. @param {string} id @param {string} [role] @param {string} [status] @returns {void} */
    member(id, role = "member", status = "active") {
      st.sql.exec(`INSERT INTO members (member_id, cover, role, status, created, updated) VALUES (?,?,?,?,?,?)`, id, id, role, status, now, now);
    },
    /** A project and its participants. @param {string} id @param {readonly string[]} [participants] @returns {void} */
    project(id, participants = []) {
      w.bundle(id, "project");
      for (const m of participants)
        st.sql.exec(`INSERT INTO project_participants (project_id, member_id, state, created, updated) VALUES (?,?,?,?,?)`,
                    id, m, "joined", now, now);
    },
  };
  return w;
}
