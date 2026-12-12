/* following's test fixture: a Durable Object storage stand-in over node:sqlite (the plane's `sql.exec` cursor shape,
   `transactionSync` as savepoints) with the real modules following reads through — record-core, membership,
   extraction (the readings events reads), provenance (the register a landing writes; product code imports neither,
   promotion reaches them), entities (the body's identifiers) and
   events (its Legistar import and observed meetings) — over the fictional test profile, to which a test adds a
   Legistar system and body scheme as test data (the profile names none).
   Services injected, coded to their requirements (K1563 (1)): `content`'s extent context (no container extent held); `monitoring`'s host (its R65: pause, epoch,
   claim, running, ranked, land; `land` registers the capture under a new bundle in the request's project and writes
   the document's reading as promotion's projection does, extraction R20), its `schedule` (R16's unscheduled
   `per_meeting` rows) and `monitor` (R1–R10's answer); and `capture.acquire`'s capture-request arm (acquisition
   R21–R23), serving bytes a test puts at an address, answering `unchanged` to a matching `heldSha`; and `standards`' reads
   R20 and R21 use (its R5, R8, R34, R37; `law-relations` R11 through its R48), over the policies a test holds in
   `w.policies`, with `content`'s table (its R45 read contract, a policy's text passages) created for the test. */
import { DatabaseSync } from "node:sqlite";
import { word, localize } from "../../../src/setup-words/index.mjs";
import { createHash } from "node:crypto";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { Extraction } from "../../../src/extraction/index.mjs";
import { provenanceOf } from "../../../src/provenance/index.mjs";
import { Entities } from "../../../src/entities/index.mjs";
import { eventsOf } from "../../../src/events/index.mjs";
import { combine } from "../../../../jurisdictions/index.mjs";
import { followingOf } from "../../../src/following/index.mjs";
import { monitoringOf, MONITOR_PAUSE_SETTING } from "../../../src/monitoring/index.mjs";
import { noSuchPlan } from "../../../src/action-plans/index.mjs";
import { retrievalOf } from "../../../src/retrieval/index.mjs";
import { listenerRefusal } from "../../../src/membership/index.mjs";
import { acquireRefusals } from "../acquisition/fixtures.mjs";
import { standardRead as standardReadFixture } from "../standards/fixtures.mjs";
import { occurrences as occurrencesFixture } from "../duties/fixtures.mjs";
import { watchReaderRegistrar } from "../plan-work/fixtures.mjs";
import { standingQuestions as standingQuestionsFixture } from "../answers/fixtures.mjs";
import { monitorAnswer } from "../monitoring/fixtures.mjs";

/** @import { View, Space, SpaceForm } from "../../../../jurisdictions/types.mjs" */

/* A stand-in short of a provider's stated kind, handed on as it is: its kind left unstated until the provider takes what
   this file hands it (ARCH: a conversion leaves unstated what a provider cannot yet take). */
/** @param v */
const unstated = (v) => v;

/* The refusals of the providers following's stand-ins answer, each made by the provider's real code (K4990; fix round 10):
   acquire's FETCH_FAILED, standards' NO_SUCH_STANDARD, duties' NO_SUCH_DUTY, plan-work's registration refusals and answers'
   standing-question refusals. A stand-in returns a copy, with the id the test's own call named. */
const FETCH_FAILED = await acquireRefusals({ kind: "fetch_failed" });
const NO_SUCH_STANDARD = standardReadFixture().absent;
const NO_SUCH_DUTY = occurrencesFixture().absent;
const WATCH_READER = watchReaderRegistrar();
const STANDING = standingQuestionsFixture();

/** The sha-256 of a text or of bytes, in hex. @param {string | Uint8Array} s @returns {string} */
export const sha = (s) => createHash("sha256").update(typeof s === "string" ? s : Buffer.from(s)).digest("hex");
export const MACHINE = "class:daemon";
export const MEMBER = "member:alice";
export const BOB = "member:bob";
export const OUTSIDER = "member:outsider";
export const T0 = Date.UTC(2026, 9, 6, 12, 0, 0);
export const DAY = 86400000;
export const CLIENT = "ellery";
export const API = `https://webapi.legistar.com/v1/${CLIENT}`;

/* The storage stand-in's rows are node:sqlite's, whose values may be bytes (a Uint8Array); extraction's, entities',
   provenance's and retrieval's stated rows leave bytes out, so the rows' kind is left unstated until they take them (ARCH:
   a user states the host its providers accept; a conversion leaves unstated what a provider cannot yet take). */
/** An empty map of the kinds stated. @template K, V @returns {Map<K, V>} */
const emptyMap = () => new Map();
const bind = (v) => (v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : v);
function cursor(rows) {
  let i = 0;
  const c = { next() { return i < rows.length ? { done: false, value: rows[i++] } : { done: true, value: undefined }; },
              [Symbol.iterator]() { return c; }, toArray() { const o = rows.slice(i); i = rows.length; return o; } };
  return c;
}
function storage() {
  const db = new DatabaseSync(":memory:");
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const t of bare.split(";")) if (t.trim()) db.exec(t);
  let n = 0;
  return {
    db,
    sql: {
      /** @param {string} q @param {...unknown} args */
      exec(q, ...args) {
      const st = db.prepare(q);
      return cursor(st.columns().length ? st.all(...args.map(bind)).map((r) => ({ ...r })) : (st.run(...args.map(bind)), []));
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

/** The test profile's view with a Legistar system (API and site hosts of one origin) and a body scheme it issues, and a
 *  register system a person scheme names, as test data. The profile's view is `jurisdictions.combine`'s, which
 *  answers one for the test profile.
 *  @param {{legistar?: boolean}} [options] @returns {View | undefined} */
export function testView({ legistar = true } = {}) {
  const view = structuredClone(combine(["test-port-ellery"]).view);
  if (legistar) {
    view.systems = [...(view.systems || []),
      { origin: "ellery.legistar", name: "Legistar (test)", hosts: ["webapi.legistar.com"], path: { re: "^/v1/ellery(/|$)", flags: "i" }, basis: "TEST" },
      { origin: "ellery.legistar", name: "Legistar site (test)", hosts: ["ellery.legistar.com"], basis: "TEST" },
      { origin: "ellery.licences", name: "Licence register (test)", hosts: ["licences.ellery.example"], basis: "TEST" }];
    /** @param {string} form @returns {SpaceForm} */
    const numeric = (form) => ({ form, pattern: { re: "^(\\d+)$" }, normal: [{ group: 1 }], basis: "TEST" });
    /** @type {SpaceForm} */
    const licence = { form: "licence", pattern: { re: "^(L-\\d{5})$" }, normal: [{ group: 1 }], basis: "TEST" };
    /* each space copied with one form more (Object.assign over a new object copies the space's own members, as a
       spread does, so `label` is the space's own) */
    /** @type {Space} */
    const body = Object.assign({}, view.spaces.body, { forms: [...view.spaces.body.forms, numeric("legistar-body")] });
    /** @type {Space} */
    const person = Object.assign({}, view.spaces.person, { forms: [...view.spaces.person.forms, licence] });
    view.spaces = { ...view.spaces, body, person };
    view.identifier_schemes = [...(view.identifier_schemes || []),
      { scheme: "legistar_body", label: "Legistar BodyId", entity_kinds: ["body"], space: "body", form: "legistar-body", systems: ["ellery.legistar"], basis: "TEST" },
      { scheme: "ellery_licence", label: "licence number", entity_kinds: ["person"], space: "person", form: "licence", systems: ["ellery.licences"], basis: "TEST" }];
  }
  return view;
}

/**
 * What `world` takes: the jurisdiction view the modules read (default `testView()`), the clock's first instant (ms,
 * default `T0`), whether retrieval is the real one (default a stand-in taking one registration), and a door a test hands
 * in retrieval's place (null: none).
 * @typedef {Object} WorldOptions
 * @property {View | undefined} [view]
 * @property {number} [now]
 * @property {boolean} [realRetrieval]
 * @property {object | null} [door]
 */
/**
 * A policy a test holds for `standards`' reads: its kind (default `policy`), what is held of it (default `text`), its
 * text passages (content ids), its access, the standard superseding it, its sight, the viewers who read it (absent: every
 * member), its period, its version basis and its law relations; a test may hold further fields of its own beside them.
 * @typedef {{id: string, kind?: string, held?: string, text?: string[], access?: unknown, superseded_by?: string | null,
 *   sight?: "group" | "bundle", readers?: string[], period?: {from: string | null, to: string | null},
 *   version_basis?: unknown, temporal?: unknown[], [field: string]: unknown}} HeldPolicy
 */
/** A plan a test holds for `actionPlans.planRead`. @typedef {{id: string, project: string | undefined, state: string, closed?: {at: string}, subjects: {key: string}[]}} HeldPlan */
/** One occurrence of a held duty: its state, and the instant it was read met. @typedef {{state: string, at?: string}} HeldOccurrence */
/** A duty a test holds for `duties`' reads. @typedef {{act: string, project: string | null, withdrawn?: unknown, occurrences: HeldOccurrence[]}} HeldDuty */
/** A standing question a test holds for `answers`' reads. @typedef {{id: string, author: string, question: string, ends: string, ended: {at: string, by: string} | null}} HeldQuestion */
/** A watched address a test holds for `monitoring`'s reads. @typedef {{address: string, bundle: string, until: string | null, projects: string[]}} HeldAddress */
/** One entry of an action's clock a test holds. @typedef {{status: string, owed_by: string, date: string, basis?: string | null, text?: string | null}} HeldClockEntry */
/** An action a test holds for `actions` and `action-clocks`' reads (`proceeding` null or absent: of none). @typedef {{id: string, proceeding?: string | null, clock: HeldClockEntry[]}} HeldAction */

/** A fresh world: the real modules, the injected host, monitoring and capture, and `following` over them. What it hands
 *  back carries monitoring's host and capture's requests as those modules hand them (neither states its types yet), so
 *  its kind is left unstated until they do (ARCH: a conversion leaves unstated what a provider cannot yet take).
 *  @param {WorldOptions} [options] */
export function world({ view = testView(), now = T0, realRetrieval = false, door = null } = {}) {
  const st = storage();
  const host = { storage: st };
  const record = recordOf(host);
  record.migrate();
  record.setSetting("jurisdiction_profiles", ["test-port-ellery"], "test");
  const membership = membershipOf(host, { record });
  membership.migrate();
  /* the real monitoring (its R65 host: pause, epoch, claim, running, ranked, and the landing through promotion) */
  const w0 = { t: now };
  const mon = monitoringOf(host, { record, membership, env: {}, now: () => w0.t, intent: null, publication: null });
  const promotion = mon.promotion;
  promotion.registerFact("producingGroup", "instance-setup", () => "test-group");
  const x = new Extraction(st, { record, membership, promotion });
  x.migrate();
  const prov = provenanceOf(host, { record, membership, promotion, now: () => "2026-10-01T00:00:00Z" });
  prov.migrate();
  const ents = new Entities(st, { record, membership, provenance: prov });
  ents.migrate();
  ents.view = () => ({ ...view, conflicts: [] });
  let clock = 0;
  /* content's extent context (its R12–R13) for a capture whose container extent this record does not hold. events states
     its `content` as the class `Content`, though its code reads `contentContextFor` alone; a stand-in cannot be that
     class, so its kind is left unstated until events states what it reads (ARCH: a conversion leaves unstated what a
     provider cannot yet take; a record handed on is stated as what its receivers state). */
  const content = unstated({ contentContextFor: () => ({ chain: null, pageCount: null, pageBoxes: null, container: { held: false }, format: null, office: null }) });
  const ev = eventsOf(host, { record, membership, provenance: prov, extraction: x, content, entities: ents,
                              now: () => new Date(Date.UTC(2026, 9, 1, 0, 0, clock++)).toISOString(), view: () => view });
  ev.migrate();
  for (const [m, role] of [["alice", "member"], ["bob", "member"], ["outsider", "member"], ["root", "admin"]])
    st.sql.exec(`INSERT OR IGNORE INTO members (member_id, cover, role, status, created, updated) VALUES (?, 'c', ?, 'active', '2026-01-01', '2026-01-01')`, m, role);

  /* The world `w` is one object, made below once every stand-in it holds is made; each stand-in reads it only when called.
     What capture, monitoring's host, plan-work and retrieval are handed (a capture request's options, a landing, a
     registered reader) is held as it comes, in the lists below, until those modules state their kinds. */
  const fetches = [];        /* each capture-request arm call's options */
  const landed = [];
  const watchReaders = [];
  const markReaders = [];

  /* ---- what bytes the network serves, and what capture did ---- */
  const capture = {
    /** @param {unknown} _body */
    async acquire(_body, opts) {
      w.fetches.push(opts);
      const q = opts.captureRequest;
      const got = w.served.get(q.locator);
      if (got === undefined) return structuredClone(FETCH_FAILED);
      const bytes = new TextEncoder().encode(got);
      const s = sha(bytes);
      w.store.set(s, bytes);
      if (q.heldSha === s) return { status: 200, body: { ok: true, existed: true, unchanged: true, capture: { sha256: s } } };
      const retrieved = new Date(w.t).toISOString().replace(/\.\d{3}Z$/, "Z");
      return { status: 200, body: { ok: true, existed: false, document: { locator: q.locator, retrieved, file: `snapshots/${s.slice(0, 12)}`,
        authority_state: "undetermined", authority_basis: `${retrieved}: fetched for a follow; no authority asserted`,
        origin: { kind: "named_request" }, attestation_attempts: [],
        ...(w.readings.has(q.locator) ? { reading: { content_type: w.readings.get(q.locator).content_type, reader_version: 1, found: true, at: retrieved,
                                                     entities: [], facts: w.readings.get(q.locator).facts } } : {}),
        provenance_chain: [{ who: "instance test (Civicsmith/0.0.0)", asserts: localize("following.fixture.these_bytes_served_for", "these bytes were served for {locator} at {retrieved}", { locator: String(q.locator), retrieved: String(retrieved) }), bound: false, via: "direct" }],
        capture: { method: q.render ? "rendered" : "direct", grade: "B", actor_class: opts.member ? "member" : "daemon", actor: opts.sessMember || null,
                   sha256: s, encoding: "binary", bytes: bytes.length, content_type: "application/json",
                   ...(q.credential ? { credentialed: { kind: q.credential.kind }, reproducible_by_public: false } : {}) } } } };
    },
  };

  /* ---- monitoring: its real host (R65), with `schedule` (R16's unscheduled per_meeting rows, which need retrieval's
     projection, a module following does not use) and `monitor` (R1–R10, monitoring's own tests') standing in ---- */
  const real = mon.sweepHost();
  const sweepHost = Object.freeze({ ...real, land: (request, filed, at, say) => {
    const r = real.land(request, filed, at, say);
    w.landed.push({ request, filed, at, say, bundle: r && ("bundle_id" in r ? r.bundle_id : undefined), answer: r });
    return r;
  } });
  const monitoring = {
    sweepHost: () => sweepHost,
    schedule: () => ({ due: [], scheduled: [], unscheduled: w.watched.map((s) => ({ bundle: s.bundle, address: s.address, frequency: "per_meeting",
      reason: word("monitoring.cadence_meeting_schedule") })) }),
    /* monitoring's real answer (its published fixture): the nth call's answer is the nth tick's, each with its own capture */
    /** @param {{bundleId: string}} args */
    async monitor({ bundleId }) { w.monitored.push({ bundleId, at: w.t }); return (await monitorAnswer({ ticks: w.monitored.length, kind: "modified" })).answer; },
    /** @param {{viewer: string | null}} args */
    monitoring: ({ viewer }) => ({ ok: true, items: w.addresses.filter((a) => membership.inSight(a.bundle, viewer))
      .map((a) => ({ state: "scheduled", address: a.address, bundle: a.bundle, until: a.until, ...(a.until ? null : { ends: "none_set" }) })) }),
    /** @param {string} address */
    addressWatchers: (address) => (w.addresses.find((a) => a.address === address) || { projects: [] }).projects,
    /** @param {{address: string, until: string | null, by: string, viewer: string | null}} args */
    addressWatchEnd: ({ address, until, by, viewer }) => {
      const a = w.addresses.find((x) => x.address === address && membership.inSight(x.bundle, viewer));
      if (!a) return { ok: false, reason: "NO_SUCH_ADDRESS", code: "NO_SUCH_ADDRESS" };
      if (w.addressRefusal) return w.addressRefusal;
      w.addressEnds.push({ address, until, by });
      a.until = until;
      return { ok: true, address, until };
    },
  };
  /* a proceeding registered with its facet {forum, kind, number} by entities (its R45), as events' own fixture does */
  let procN = 0;
  /* ---- standards: the policies a test holds, each {id, kind?, held?, text: [content ids], superseded_by?, access?,
     sight?: "group" | "bundle", readers?: [viewer], period?, version_basis?, temporal?: [law relations]} ---- */
  /* `content`'s table as its R45 read contract states it (the columns R20 reads, and those the row needs) */
  st.sql.exec(`CREATE TABLE IF NOT EXISTS content (content_id TEXT PRIMARY KEY, capture_sha TEXT NOT NULL, bundle_id TEXT NOT NULL,
               extent_kind TEXT NOT NULL, extent TEXT NOT NULL, ref TEXT NOT NULL, minted_by TEXT NOT NULL, at TEXT NOT NULL)`);
  /** @param {string} id */
  const pol = (id) => w.policies.find((p) => p.id === id) || null;
  /** @param {HeldPolicy} p */
  const answer = (p) => ({ id: p.id, kind: p.kind || "policy", held: p.held || "text", text: p.text || [], access: p.access ?? null,
    superseded_by: p.superseded_by ?? null, sight: { class: p.sight || "group" }, period: p.period || { from: null, to: null },
    version_basis: p.version_basis ?? null });
  /** @param {HeldPolicy | null} p @param {string} viewer @returns {boolean} */
  const reads = (p, viewer) => !!p && (viewer === MACHINE || (p.readers ? p.readers.includes(viewer) : /^member:/.test(String(viewer))));
  const standards = {
    /** @param {{kind: string, after?: string | null, limit?: number, viewer: string}} args */
    standardsIn({ kind, after = null, limit = 200, viewer }) {
      w.standardReads++;
      const all = w.policies.filter((p) => (p.kind || "policy") === kind && reads(p, viewer)).sort((a, b) => (a.id < b.id ? -1 : 1))
        .filter((p) => after === null || p.id > after);
      const page = all.slice(0, limit);
      return { ok: true, items: page.map(answer), truncated: all.length > limit, cursor: all.length > limit ? page.at(-1).id : null };
    },
    /** @param {{id: string, viewer: string}} args */
    standardRead({ id, viewer }) { const p = pol(id); return p && reads(p, viewer) ? { ok: true, ...answer(p) } : { ...structuredClone(NO_SUCH_STANDARD), id, standard: id }; },
    /** @param {string} id @param {string} viewer */
    isMeasure(id, viewer) { const p = pol(id); return !!p && (p.held || "text") === "text" && reads(p, viewer); },
    /** @param {{standard: string}} args */
    lawRelationsOf({ standard }) { const p = pol(standard); return { ok: true, standard, temporal: (p && p.temporal) || [], referential: [] }; },
  };
  /* ---- the plans, duties, standing questions and watched addresses the watches of R22–R26 read, each a stand-in coded
     to its provider's requirements (action-plans R6/R22 planRead, noSuchPlan, refusePlanClosed; plan-work R9's door,
     R13's matterPromiseDuties with R15's met_at; duties R7 readDuty, R9–R11 occurrencesOf; answers R16, R34; monitoring
     R32, R71, R72) ---- */
  const actionPlans = {
    /** @param {{id: string, viewer?: string | null}} args */
    planRead({ id, viewer }) {
      const p = w.plans.get(id);
      if (!p || (viewer != null && !membership.inSight(p.project, viewer))) return noSuchPlan(id ?? null);
      return { ok: true, ...structuredClone(p) };
    },
  };
  /** @param {HeldDuty | undefined} d @param {string | null} viewer */
  const dutySeen = (d, viewer) => viewer === MACHINE || (!!d && (!d.project || membership.inSight(d.project, viewer)));
  const duties = {
    /** @param {{dutyId: string, viewer: string | null}} args */
    readDuty({ dutyId, viewer }) {
      const d = w.dutiesHeld.get(dutyId);
      return d && dutySeen(d, viewer) ? { ok: true, found: true, duty: { duty_id: dutyId, performance: { act: d.act }, withdrawn: d.withdrawn || null } }
        : { ok: true, found: false, duty_id: dutyId };
    },
    /** @param {{dutyId: string, asOf?: string, viewer: string | null}} args */
    occurrencesOf({ dutyId, viewer }) {
      w.occurrenceReads++;
      const d = w.dutiesHeld.get(dutyId);
      if (!d || !dutySeen(d, viewer)) return { ...structuredClone(NO_SUCH_DUTY), duty_id: dutyId };
      return { ok: true, duty_id: dutyId, occurrences: d.occurrences.map((o, i) => ({ key: `k${i}`, state: o.state,
        evidence: o.at ? [{ kind: "event", event_id: "EV", at: o.at }] : [] })) };
    },
  };
  const planWork = {
    /** @param {string} module @param {unknown} fn */
    registerWatchReader(module, fn) {
      if (typeof fn !== "function" || !module) return structuredClone(module ? WATCH_READER.noReader : WATCH_READER.noModule);
      if (w.watchReaders.length) return { ...structuredClone(WATCH_READER.again), module: w.watchReaders[0].module };
      w.watchReaders.push({ module, fn });
      return { ok: true, module };
    },
    /** @param {{plan: string, matter: string | {key: string} | null, nowMs?: number, viewer: string | null}} args */
    matterPromiseDuties({ plan, matter, nowMs, viewer }) {
      w.promiseReads.push({ plan, matter, nowMs, viewer });
      const p = actionPlans.planRead({ id: plan, viewer });
      if (!p.ok) return p;
      const key = typeof matter === "string" ? matter : matter && matter.key;
      if (!p.subjects.some((x) => x.key === key))
        return { ok: false, reason: "MATTER_NOT_OF_PLAN", code: "MATTER_NOT_OF_PLAN", check: "C-151.1", detail: localize("following.fixture.plan_not_about_matter", "the plan is not about that matter. Nothing was written."), plan };
      const ids = w.promises.get(`${plan} ${key}`) || [];
      const ds = ids.map((id) => ({ duty_id: id, occurrences: w.dutiesHeld.get(id).occurrences }));
      const all_met = ds.length > 0 && ds.every((d) => d.occurrences.length && d.occurrences.every((o) => o.state === "met"));
      /* R15: when all met, the instant the last of them was read met; else null */
      const met_at = all_met ? ds.flatMap((d) => d.occurrences.map((o) => o.at)).sort().at(-1) ?? null : null;
      const a = { ok: true, plan, matter: key, duties: ds, all_met, partial: false, met_at };
      return w.promiseAnswer ? w.promiseAnswer(plan, key, a) : a;
    },
  };
  const answers = {
    /** @param {{viewer: string | null}} args */
    standingQuestionsOf({ viewer }) { return { ok: true, questions: [...w.questions.values()].filter((q) => q.author === viewer).map((q) => ({ ...q })) }; },
    /** @param {{id: string, author: string}} args */
    standingQuestionEnd({ id, author }) {
      const q = w.questions.get(id);
      if (!q || q.author !== author) return { ...structuredClone(STANDING.noSuch), id };
      q.ended = { at: new Date(w.t).toISOString().replace(/\.\d{3}Z$/, "Z"), by: author };
      return { ok: true, id, ended: q.ended };
    },
    /** @param {{id: string, ends: string, author: string}} args */
    standingQuestionEndSet({ id, ends, author }) {
      const q = w.questions.get(id);
      if (!q || q.author !== author) return { ...structuredClone(STANDING.noSuchEndSet), id };
      if (q.ended) return { ...structuredClone(STANDING.ended), id };
      const was = q.ends; q.ends = ends;
      return { ok: true, id, ends, was };
    },
  };
  /* ---- actions' `actionsFor` (its R30, R65) and action-clocks' `ourDeadlines` (its R18), over the actions a test holds in
     `w.actionRows`: {id, proceeding?, clock: [{status, owed_by, date, basis?, text?}]}. Both page in id order. ---- */
  const actions = {
    /** @param {{proceeding?: string | null, after?: string | null, limit?: number}} [args] */
    actionsFor({ proceeding = null, after = null, limit = 200 } = {}) {
      const all = w.actionRows.filter((a) => (!proceeding || a.proceeding === proceeding) && (after === null || a.id > after)).sort((a, b) => (a.id < b.id ? -1 : 1));
      const page = all.slice(0, limit);
      return { ok: true, items: page.map((a) => ({ id: a.id })), limit, truncated: all.length > limit, cursor: page.length ? page.at(-1).id : null };
    },
  };
  const actionClocks = {
    /** @param {{from?: string | null, to?: string | null, after?: string | null, limit?: number, viewer?: string | null}} [args] */
    ourDeadlines({ from = null, to = null, after = null, limit = 500, viewer = null } = {}) {
      w.deadlineReads.push({ from, to, after, viewer });
      /** @type {{action: string, ord: number, date: string, basis: string | null, text: string | null, owed_by: string, zone: string, local_day: string, past: boolean}[]} */
      const all = [];
      for (const a of [...w.actionRows].sort((x, y) => (x.id < y.id ? -1 : 1)))
        a.clock.forEach((e, i) => {
          if (e.status !== "pending" || e.owed_by !== "group" || (from && e.date < from) || (to && e.date > to)) return;
          all.push({ action: a.id, ord: i, date: e.date, basis: e.basis ?? null, text: e.text ?? null, owed_by: "group", zone: "America/New_York", local_day: "2026-10-06", past: e.date < "2026-10-06" });
        });
      const from2 = after ? all.filter((d) => `${d.action}#${d.ord}` > after) : all;
      const page = from2.slice(0, limit);
      return { ok: true, items: page, limit, truncated: from2.length > limit, cursor: page.length ? `${page.at(-1).action}#${page.at(-1).ord}` : null };
    },
  };
  /* retrieval's door for the marks read (its R86, K31's pattern): a stand-in taking one registration, or, with
     `realRetrieval`, the real retrieval, whose `browse` (its R85) a test calls over the registered read */
  const retrieval = door ? door : realRetrieval ? retrievalOf(host, { record, membership, promotion, extraction: x })
    : {
        /** @param {string} module @param {unknown} fn */
        registerBrowseMarks(module, fn) {
          const refused = listenerRefusal(w.markReaders, module, fn);
          if (refused) return refused;
          w.markReaders.push({ module, fn });
          return { ok: true, module };
        } };

  const w = { st, host, record, membership, x, prov, ents, ev, view, mon, promotion, get t() { return w0.t; }, set t(v) { w0.t = v; },
    /** @param {string} q @param {...unknown} a */
    rows: (q, ...a) => [...st.sql.exec(q, ...a)],
    /** @param {string} q @param {...unknown} a */
    one: (q, ...a) => [...st.sql.exec(q, ...a)][0] || null,
    /** @type {Map<string | null, string>} address → the text served there */
    served: emptyMap(),
    /** @type {Map<string, Uint8Array>} sha → bytes */
    store: emptyMap(),
    /** @type {Map<string, {content_type: string, facts: unknown}>} address → the reading a landing of that address carries */
    readings: emptyMap(),
    fetches,
    /** @param {string | null} address @param {unknown} body */
    serve: (address, body) => { w.served.set(address, typeof body === "string" ? body : JSON.stringify(body)); },
    landed,
    /** @type {{bundle: string, address: string}[]} per_meeting subjects */
    watched: [],
    /** @type {{bundleId: string, at: number}[]} */
    monitored: [],
    /** @param {boolean} on */
    pause: (on) => record.setSetting(MONITOR_PAUSE_SETTING, on ? { paused: true, by: "class:admin", at: "2026-10-01T00:00:00Z" } : { paused: false }, "class:admin"),
    /** @param {string} id @param {{type?: string, project?: string}} [options] @returns {string} */
    bundle: (id, { type = "information", project = "" } = {}) => {
      st.sql.exec(`INSERT OR IGNORE INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated, bundle_sha, row_version, project)
                   VALUES (?, ?, 'g', 't', 'collected', '2026-01-01', '2026-01-01', 'x', 1, ?)`, id, type, project);
      return id;
    },
    /** @param {string} id @param {string} [participant] @returns {string} */
    project: (id, participant = "alice") => {
      w.bundle(id, { type: "project" });
      st.sql.exec(`INSERT INTO project_participants (project_id, member_id, state, owner, created, updated) VALUES (?, ?, 'joined', 1, '2026-01-01', '2026-01-01')`, id, participant);
      return id;
    },
    /** @param {string} label @param {string} [kind] */
    entity: (label, kind = "body") => ents.createEntity({ kind, label, note: "a subject the test registers", declaredBy: MEMBER }).entity_id,
    /** @param {string} label @param {string} [kind] */
    proceeding: (label, kind = "commitment_suit") => {
      const forum = w.entity(`${label}, its forum`, "institution");
      const r = ents.createEntity({ kind: "proceeding", label, note: "a proceeding the test registers", declaredBy: MEMBER,
                                    proceeding: { forum, kind, number: `MC-26-${String(1000 + procN++).slice(-4)}` } });
      if (!r.ok) throw new Error(`fixture: createEntity refused ${r.reason}: ${r.detail}`);
      return r.entity_id;
    },
    /** @param {unknown} entityId @param {string} scheme @param {string | number} id @returns {void} */
    identify: (entityId, scheme, id) => {
      const r = ents.addIdentifier({ entityId, scheme, id: String(id), basis: "the test's cited source", by: MEMBER });
      if (!r.ok) throw new Error(`fixture: addIdentifier refused ${r.reason}: ${r.detail}`);
    },
    /** @type {HeldPolicy[]} */
    policies: [],
    standardReads: 0,
    /* a policy's text passage, held from a capture with a direct receipt at `address` retrieved at `retrieved` */
    /** @param {string} contentId @param {string} captureSha @param {string} bundleId @param {string | null} address @param {string} retrieved @returns {string} */
    policyText: (contentId, captureSha, bundleId, address, retrieved) => {
      st.sql.exec(`INSERT INTO content (content_id, capture_sha, bundle_id, extent_kind, extent, ref, minted_by, at) VALUES (?,?,?,'document','{}','the whole document','plane',?)`,
                  contentId, captureSha, bundleId, retrieved);
      if (address) prov.recordReceipt({ address, addressNorm: address, captureSha, retrieved });
      return contentId;
    },
    standards,
    /** @type {Map<string, HeldPlan>} id → the plan */
    plans: emptyMap(),
    /** @param {string} id @param {{project?: string, state?: string, closedAt?: string | null, matters?: string[]}} [options] @returns {string} */
    plan: (id, { project, state = "open", closedAt = null, matters = ["inquiry:I-1"] } = {}) => {
      w.plans.set(id, { id, project, state, ...(closedAt ? { closed: { at: closedAt } } : null), subjects: matters.map((key) => ({ key })) });
      return id;
    },
    /** @param {string} id @param {string} at @returns {void} */
    close: (id, at) => { const p = w.plans.get(id); p.state = "closed"; p.closed = { at }; },
    /** @type {Map<string, string[]>} `${plan} ${matter}` → [duty ids] (the matter's adopted promise-duties) */
    promises: emptyMap(),
    /** @type {Map<string, HeldDuty>} id → the duty; an occurrence's `at` the instant read met */
    dutiesHeld: emptyMap(),
    /* duties.occurrencesOf calls (R27: never read for promises_met) */
    occurrenceReads: 0,
    /** @type {{plan: string, matter: string | {key: string} | null, nowMs: number | undefined, viewer: string | null}[]} matterPromiseDuties calls */
    promiseReads: [],
    /** @type {((plan: string, matter: string | null, answer: object) => unknown) | null} a test's override of plan-work's answer */
    promiseAnswer: null,
    /** @param {string} id @param {{act?: string, project?: string | null, met?: (string | null)[]}} [options] @returns {string} */
    duty: (id, { act = "publish the audit", project = null, met = [] } = {}) => {
      w.dutiesHeld.set(id, { act, project, occurrences: met.map(/** @param {string | null} at @returns {HeldOccurrence} */ (at) => (at ? { state: "met", at } : { state: "pending" })) });
      return id;
    },
    watchReaders,
    /** @type {Map<string, HeldQuestion>} id → the question */
    questions: emptyMap(),
    /** @param {string} id @param {string} author @param {{ends?: string, question?: string}} [options] @returns {string} */
    question: (id, author, { ends = "2026-12-31", question = "Anything new on the budget?" } = {}) => {
      w.questions.set(id, { id, author, question, ends, ended: null });
      return id;
    },
    /** @type {HeldAddress[]} */
    addresses: [],
    /** @param {string} address @param {string} bundle @param {{projects?: string[]}} [options] @returns {string} */
    address: (address, bundle, { projects = [] } = {}) => { w.bundle(bundle); w.addresses.push({ address, bundle, until: null, projects }); return address; },
    /** @type {{address: string, until: string | null, by: string}[]} */
    addressEnds: [],
    /** @type {HeldAction[]} */
    actionRows: [],
    /** @type {{from: string | null, to: string | null, after: string | null, viewer: string | null}[]} */
    deadlineReads: [],
    markReaders };
  /* the stand-ins of action-plans, duties, plan-work, answers, actions, action-clocks and retrieval, held as they come
     (a test reads their answers as they are, before narrowing them), in the order they always were. Duties' stand-in
     is in the world's kind (a test narrows its `occurrencesOf` answer, NO_SUCH_DUTY's refusal or the occurrences); the
     others are outside it: retrieval is a test's door, the real retrieval or the stand-in, which together read only as
     an object */
  Object.assign(w, { actionPlans });
  const held = Object.assign(w, { duties });
  Object.assign(w, { planWork, answers, actions, actionClocks, retrieval });
  return Object.assign(held, { f: followingOf(host, { record, membership, capture, entities: ents, events: ev, monitoring, standards, view: () => view,
                                                    actionPlans, planWork, duties, answers, actions, actionClocks, retrieval, now: () => w.t,
                                                    /** @param {string} s */
                                                    bytes: async (s) => w.store.get(s) || null }),
                            capture, monitoring, sweepHost });
}

/* ---- captured Legistar JSON for a fictional body (BodyId 41) ---- */
export const BODY_ID = 41;
/**
 * A Legistar meeting (event) row as the API answers it.
 * @typedef {{EventId: number, EventBodyId: number, EventBodyName: string, EventDate: string, EventTime: string,
 *   EventAgendaStatusName: string, EventMinutesStatusName: string, EventAgendaLastPublishedUTC: string | null,
 *   EventMinutesLastPublishedUTC: string | null, EventInSiteURL: string | null}} MeetingRow
 */
/**
 * The fields of a meeting row a test replaces.
 * @typedef {{EventBodyId?: number, EventBodyName?: string, EventDate?: string, EventTime?: string,
 *   EventAgendaStatusName?: string, EventMinutesStatusName?: string, EventAgendaLastPublishedUTC?: string | null,
 *   EventMinutesLastPublishedUTC?: string | null, EventInSiteURL?: string | null}} MeetingFields
 */
/**
 * A Legistar agenda item row as the API answers it.
 * @typedef {{EventItemId: number, EventItemEventId: number, EventItemAgendaNumber: string, EventItemMatterId: number | null,
 *   EventItemMatterFile: string | null, EventItemTitle: string, EventItemActionName: string | null,
 *   EventItemPassedFlag: number | null, EventItemMoverId: number | null, EventItemSeconderId: number | null}} ItemRow
 */
/**
 * The fields of an item row a test replaces.
 * @typedef {{EventItemAgendaNumber?: string, EventItemMatterId?: number | null, EventItemMatterFile?: string | null,
 *   EventItemTitle?: string, EventItemActionName?: string | null, EventItemPassedFlag?: number | null,
 *   EventItemMoverId?: number | null, EventItemSeconderId?: number | null}} ItemFields
 */
/**
 * A Legistar vote row as the API answers it.
 * @typedef {{VoteId: number, VoteEventItemId: number, VotePersonId: number, VoteValueName: string, VoteResult: number}} VoteRow
 */
/**
 * A Legistar matter row as the API answers it.
 * @typedef {{MatterId: number, MatterFile: string, MatterTypeName: string, MatterStatusName: string,
 *   MatterIntroDate: string | null, MatterPassedDate: string | null, MatterEnactmentNumber: string | null,
 *   MatterEnactmentDate: string | null}} MatterRow
 */
/**
 * The fields of a matter row a test replaces.
 * @typedef {{MatterFile?: string, MatterTypeName?: string, MatterStatusName?: string, MatterIntroDate?: string | null,
 *   MatterPassedDate?: string | null, MatterEnactmentNumber?: string | null, MatterEnactmentDate?: string | null}} MatterFields
 */
/** @param {number} id @param {string} date @param {string} time @param {MeetingFields} [extra] @returns {MeetingRow} */
export const meetingRow = (id, date, time, extra = {}) => ({ EventId: id, EventBodyId: BODY_ID, EventBodyName: "Port Ellery Selectboard",
  EventDate: `${date}T00:00:00`, EventTime: time, EventAgendaStatusName: "Final", EventMinutesStatusName: "Draft",
  EventAgendaLastPublishedUTC: null, EventMinutesLastPublishedUTC: null, EventInSiteURL: null, ...extra });
/** @param {number} id @param {number} eventId @param {ItemFields} [extra] @returns {ItemRow} */
export const itemRow = (id, eventId, extra = {}) => ({ EventItemId: id, EventItemEventId: eventId, EventItemAgendaNumber: "1",
  EventItemMatterId: 900, EventItemMatterFile: "26-0001", EventItemTitle: "A resolution", EventItemActionName: "Adopted",
  EventItemPassedFlag: 1, EventItemMoverId: null, EventItemSeconderId: null, ...extra });
/** @param {number} id @param {number} itemId @param {number} personId @param {string} [value] @returns {VoteRow} */
export const voteRow = (id, itemId, personId, value = "Content") => ({ VoteId: id, VoteEventItemId: itemId, VotePersonId: personId, VoteValueName: value, VoteResult: 1 });
/** @param {number} id @param {MatterFields} [extra] @returns {MatterRow} */
export const matterRow = (id, extra = {}) => ({ MatterId: id, MatterFile: `26-${id}`, MatterTypeName: "Ordinance", MatterStatusName: "Introduced",
  MatterIntroDate: "2026-09-01T00:00:00", MatterPassedDate: null, MatterEnactmentNumber: null, MatterEnactmentDate: null, ...extra });

/**
 * The part of a world `body` uses: an entity registered (its id as entities' `createEntity` answers it) and a scheme
 * identifier held on it.
 * @typedef {{readonly entity: (label: string, kind?: string) => unknown,
 *            readonly identify: (entityId: unknown, scheme: string, id: string | number) => void}} BodyWorld
 */

/** A followed Legistar body: registered, with its BodyId in the test scheme.
 *  @param {BodyWorld} w @param {string} [label] */
export function body(w, label = "Port Ellery Selectboard") {
  const id = w.entity(label);
  w.identify(id, "legistar_body", BODY_ID);
  return id;
}

/** An observed meeting of `body` in `events`: a member's event concerning the body, attested by a dated fact of a held
 *  capture (`value` a local minute in the profile's zone), with `status`.
 *  The world `w` is left unstated: events states no kind for what `recordDatedFact` and `createEvent` answer, so their
 *  refusals are told apart only as read here (ARCH: a conversion leaves unstated what a provider cannot yet take).
 *  @param w @param {unknown} bodyId @param {string} value @param {string} [status] */
export function observedMeeting(w, bodyId, value, status = "EventScheduled") {
  const s = sha(`meeting ${value} ${Math.random()}`);
  w.bundle("INFO-2026-0900-minutes");
  w.st.sql.exec(`INSERT OR REPLACE INTO register (capture_sha, bundle_id, path, encoding, bytes, registered) VALUES (?, 'INFO-2026-0900-minutes', 'snapshots/m', 'utf8', 1, '2026-10-01T00:00:00Z')`, s);
  w.x.writeReading({ bundleId: "INFO-2026-0900-minutes", captureSha: s, composed: true,
    reading: { content_type: "text/html", reader_version: 1, found: true, at: "2026-10-01T00:00:00Z", entities: [], facts: {} } });
  const df = w.ev.recordDatedFact({ captureSha: s, extent: { kind: "document" }, kind: "meeting", value, method: "read by a member", by: MEMBER });
  if (!df.ok) throw new Error(`fixture: dated fact refused ${df.reason}: ${df.detail}`);
  const e = w.ev.createEvent({ kind: "meeting", status, concerns: [bodyId], attestations: [{ datedFactId: df.dated_fact.dated_fact_id }], by: MEMBER });
  if (!e.ok) throw new Error(`fixture: createEvent refused ${e.reason}: ${e.detail}`);
  return e.event_id ?? e.event?.event_id;
}

/** An event of a proceeding in `events`: a member's event concerning it, dated by a fact of a held capture (`value` a
 *  local minute or day in the profile's zone).
 *  The world `w` is left unstated, as for `observedMeeting`.
 *  @param w @param {unknown} proceedingId @param {string} value @param {string} [kind] @param {string} [status] */
export function proceedingEvent(w, proceedingId, value, kind = "hearing", status = "EventScheduled") {
  const s = sha(`proceeding event ${kind} ${value} ${Math.random()}`);
  w.bundle("INFO-2026-0901-docket");
  w.st.sql.exec(`INSERT OR REPLACE INTO register (capture_sha, bundle_id, path, encoding, bytes, registered) VALUES (?, 'INFO-2026-0901-docket', 'snapshots/d', 'utf8', 1, '2026-10-01T00:00:00Z')`, s);
  w.x.writeReading({ bundleId: "INFO-2026-0901-docket", captureSha: s, composed: true,
    reading: { content_type: "text/html", reader_version: 1, found: true, at: "2026-10-01T00:00:00Z", entities: [], facts: {} } });
  const df = w.ev.recordDatedFact({ captureSha: s, extent: { kind: "document" }, kind, value, method: "read by a member", by: MEMBER });
  if (!df.ok) throw new Error(`fixture: dated fact refused ${df.reason}: ${df.detail}`);
  const e = w.ev.createEvent({ kind, status, concerns: [proceedingId], attestations: [{ datedFactId: df.dated_fact.dated_fact_id }], by: MEMBER });
  if (!e.ok) throw new Error(`fixture: createEvent refused ${e.reason}: ${e.detail}`);
  return { event: e.event_id ?? e.event?.event_id, capture: s };
}
