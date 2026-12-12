/* filings over the modules it uses, every one the real one (K253): record-core, membership, promotion, provenance,
   attestation (split from provenance, N512), content, inquiry and publication on publication's own test world, and the layer-9 modules standards, conformance,
   consequences and actions, each through its own factory on the same host. A real SQLite database stands in for a
   Durable Object's storage. What only a later module or instance setup fills (the provider of promotion's fact
   `producingGroup`, publication's world registering it as instance-setup does; retrieval's registrations) is a stand-in
   the test controls: filings reads the group through the real promotion's `fact` (R3, N331). Every test drives `filings` at its interface, and changes the record
   only through the acts of the modules that own it. */
import { createHash } from "node:crypto";
import { world as publicationWorld, V, NOW } from "../publication/fixture.mjs";
import { filingsOf, filingsOps, Filings } from "../../../src/filings/index.mjs";
import { consequencesModule } from "../../../src/consequences/index.mjs";
import { standardsOf } from "../../../src/standards/index.mjs";
import { conformanceOf } from "../../../src/conformance/index.mjs";
import { actionsOf } from "../../../src/actions/index.mjs";
import { publicReadOf } from "../../../src/public-read/index.mjs";
import { attestationOf } from "../../../src/attestation/index.mjs";
import { LocalFacts } from "../../../src/local-facts/index.mjs";
import { eventsOf } from "../../../src/events/index.mjs";
import { projectRosterOf } from "../../../src/project-roster/index.mjs";
import { FilingTemplates, filingTemplatesOf } from "../../../src/filing-templates/index.mjs";
import { caseInputsOf } from "../../../src/case-inputs/index.mjs";
import { get as profileOf, combine } from "../../../../jurisdictions/index.mjs";
/** @import { FixtureRow, FixtureStorage, FixtureValue, FixtureCursor } from "../publication/fixture.mjs" */
/** @import { RecordCore } from "../../../src/record-core/index.mjs" */
/** @import { Membership } from "../../../src/membership/index.mjs" */
/** @import { PromoteAnswer } from "../../../src/promotion/index.mjs" */
/** @import { ProvenanceService } from "../../../src/provenance/index.mjs" */
/** @import { Actions } from "../../../src/actions/index.mjs" */
/** @import { Obj } from "../../../src/standards/index.mjs" */
/** @import { FilingsDeps } from "../../../src/filings/index.mjs" */
/** @import { DeterminationInput } from "../../../src/conformance/index.mjs" */
/** @import { Profile, Template, ActionKind } from "../../../../jurisdictions/types.mjs" */

/** A value an action's bundle.md states in one of its maps or lists, written as quoted text. @typedef {string | number | boolean | null} Scalar */
/** A map of an action's bundle.md (its counterparty, a partner, its press terms, an override's ground). @typedef {{[field: string]: Scalar}} ScalarMap */
/** A dated clock entry of an action (actions R18's `clock`). @typedef {{text?: string, description?: string, date?: string, basis?: string, basis_kind?: string, status?: string}} ClockEntry */
/** A leg of an action's basis. @typedef {{target: string, kind: string}} BasisLeg */
/** A move of an action's state, as `state_history` holds it. @typedef {{at: string, from: string, to: string, reason?: string, by?: string}} StateMove */
/** A governing law an action states through actions' R18 act. @typedef {{level: string, citation: string}} GoverningLaw */
/**
 * An action as a test writes it: each member of its bundle.md (`actionMd`), and for `x.action` its id and the governing
 * laws stated after it (`laws: null` states none).
 * @typedef {Object} ActionDoc
 * @property {string} [id]
 * @property {string} [kind]
 * @property {number | string | null | undefined} [risk_tier]
 * @property {string | null | undefined} [state]
 * @property {string | null | undefined} [resolution]
 * @property {ScalarMap | null | undefined} [counterparty]
 * @property {ClockEntry[] | undefined} [clock]
 * @property {BasisLeg[] | undefined} [legs]
 * @property {string | null | undefined} [law]
 * @property {ScalarMap[] | undefined} [partners]
 * @property {ScalarMap | undefined} [press_terms]
 * @property {boolean | undefined} [breach]
 * @property {string | null | undefined} [project]
 * @property {string | null | undefined} [override]
 * @property {ScalarMap | undefined} [ground]
 * @property {StateMove[] | undefined} [state_history]
 * @property {GoverningLaw[] | null | undefined} [laws]
 */
/** An active jurisdiction profile as filings is handed one: a held profile's id, or the profile itself. @typedef {string | Profile} ProfileGiven */
/** A profile reader, as jurisdictions' `get` reads one. @typedef {(id: unknown) => Profile | null} ProfileReader */
/** The promotion instance as these helpers reach it (promotion exports no kind for its instance): `promote` (its R1). @typedef {{promote: (pkg: unknown) => PromoteAnswer}} PromotionFacade */
/**
 * The parts of publication's test world (its fixture's `world`) these helpers read, none of which they replace.
 * @typedef {{readonly st: FixtureStorage, readonly host: {storage: FixtureStorage}, readonly record: RecordCore,
 *   readonly membership: Membership, readonly clock: {now: string}, readonly promotion: PromotionFacade,
 *   readonly prov: ProvenanceService}} WorldParts
 */
/** One standard a determination weighs, and its outcome (conformance R1). @typedef {{standard: string, outcome: string}} StandardOutcome */
/** What a test replaces of the fixture's determination: its standards, and any other part of conformance's input as the test sends it. @typedef {{standards?: StandardOutcome[], [part: string]: unknown}} DetermineOver */
/**
 * The name of one of filings' ops, as `filingsOps` answers them.
 * @typedef {"filingprepare" | "communicationprepare" | "templatesave" | "filingapprove" | "filingsecondapprove" | "jointsignatory"
 *   | "holdnoticeprepare" | "templatesforaction" | "filingsent" | "counselpacket" | "counselpacketread" | "counselpacketexport"
 *   | "filingsfor" | "filingread" | "stakeatpreparation" | "theorypropose" | "availableactions"} FilingsOpName
 */
/** An event a test registers through `x.event` (events R6). @typedef {{kind?: string, value?: string | null, concerns?: string[], capture?: string, by?: string}} EventArgs */

export { V, NOW };
export const MACHINE = "class:daemon";
/** A viewer the plane admits to nothing (membership R43): every bundle is invisible to it. */
export const STRANGER = "stranger";
/** @param {string} s @returns {string} the SHA-256 of `s` as UTF-8, in hex */
export const sha = (s) => createHash("sha256").update(s, "utf8").digest("hex");
export const F = "INQ-2026-0001", DOC = "INFO-2026-0001-minutes", EVID = "INFO-2026-0002-ledger";
export const CASE = "CASE-2026-0001";
export const PROFILE = "test-port-ellery";
/** A member's own words for a bylaw complaint (R28): every blank but `law` is filled from the fixture's record, and a
 *  bylaw complaint states no law, so `law` is left `[UNFILLED: law]` for the approving member to write in. */
export const WORDS = "To the {{counterparty_role}}: {{act}} does not conform to {{standards}}, under {{law}}.";
export const LAW = "P.E.B.L. § 12";
/** R8 (DEC-88): the author's words on why a packet is assembled, which every packet a test assembles sends. */
export const WHY = "Counsel is asked whether the works order can be set aside.";

/** @param {Scalar | undefined} v @returns {string} */
const q = (v) => JSON.stringify(String(v));
/** An action's bundle.md from `o` (`kind`, `risk_tier`, `state`, `resolution`, `counterparty`, `clock`, `legs`, `law`,
 *  `breach`, `override` (a premise override's reason, actions R8), `state_history`).
 *  @param {string} id @param {ActionDoc} o @returns {string} */
export function actionMd(id, o) {
  const cp = o.counterparty;
  const lines = ["---", `id: ${id}`, "object_type: action", `title: ${id}`, `current_state: ${o.state ?? "active"}`,
    'created: "2026-03-10T00:00:00Z"', 'last_updated: "2026-03-10T00:00:00Z"', `action_kind: ${o.kind}`,
    ...(o.risk_tier != null && o.risk_tier !== "undetermined" ? [`risk_tier: ${o.risk_tier}`] : []),
    ...(o.resolution ? [`resolution: ${o.resolution}`] : []),
    ...(cp ? ["counterparty:", ...Object.entries(cp).map(([k, v]) => `  ${k}: ${q(v)}`)] : []),
    ...(o.clock && o.clock.length ? ["clock:", ...o.clock.flatMap((c) => [`  - text: ${q(c.text)}`, `    description: ${q(c.description)}`,
        `    date: "${c.date}"`, `    basis: ${q(c.basis)}`, `    status: ${c.status}`])] : []),
    ...(o.legs && o.legs.length ? ["action_basis:", ...o.legs.flatMap((l) => [`  - target: ${l.target}`, `    kind: ${l.kind}`])] : []),
    ...(o.law ? [`law: ${q(o.law)}`] : []),
    /* actions R78, R79 (T45): partners by role and organisation; a press action's terms */
    ...(o.partners ? ["partners:", ...o.partners.flatMap((x) => Object.entries(x).map(([k, v], i) => `${i ? "    " : "  - "}${k}: ${q(v)}`))] : []),
    ...(o.press_terms ? ["press_terms:", ...Object.entries(o.press_terms).map(([k, v]) => `  ${k}: ${q(v)}`)] : []),
    ...(o.breach ? ["breach: true"] : []),
    /* T50 (filings R60): an action that names its own project */
    ...(o.project ? [`project: ${o.project}`] : []),
    /* actions R74 (T45): an override states its ground, held flat (K2849): a legal deadline unless `ground` says otherwise */
    ...(o.override ? ["premise_override:", ...Object.entries(o.ground || { kind: "legal_deadline", citation: "Test Stat. § 9.20", date: "2026-04-01" })
                       .map(([k, v]) => `  ground_${k}: ${q(v)}`), `  reason: ${q(o.override)}`] : []),
    ...(o.state_history && o.state_history.length ? ["state_history:", ...o.state_history.flatMap((h) => [
        `  - timestamp: "${h.at}"`, `    from_state: ${h.from}`, `    to_state: ${h.to}`, `    blurb: ${q(h.reason ?? "moved")}`,
        `    author: ${h.by ?? V("olive")}`])] : []),
    "---", "", "An action.", ""];
  return lines.join("\n");
}

/* workerd's `sql.exec` answers a cursor, never an array: rows are read by iterating it (or its `toArray()`/`one()`),
   and `[0]` of it is undefined. It also refuses a LIKE or GLOB pattern over 50 bytes ("LIKE or GLOB pattern too
   complex"), which node:sqlite does not (K313). The world's storage answers as workerd does, so code that indexes a
   cursor or writes a long pattern fails here as it would in the durable object (K316). */
export const WORKERD_PATTERN_CAP = 50;
/** @param {FixtureStorage} st */
function workerdShaped(st) {
  const exec = st.sql.exec.bind(st.sql);
  st.sql.exec = (q, ...args) => {
    /* the pattern's group always takes part in a match, so `?? ""` is never reached (as publication's own fixture reads it) */
    const literal = [...q.matchAll(/\b(?:GLOB|LIKE)\s+'((?:[^']|'')*)'/gi)].map((m) => (m[1] ?? "").replace(/''/g, "'"));
    const bound = /\b(?:GLOB|LIKE)\s+\?|\b(?:glob|like)\s*\(/i.test(q) ? args.filter((a) => typeof a === "string") : [];
    if ([...literal, ...bound].some((p) => Buffer.byteLength(p) > WORKERD_PATTERN_CAP))
      throw new Error("LIKE or GLOB pattern too complex");
    /* publication's storage answers its rows as an array or as a cursor (its `FixtureSql`): read either as the rows */
    const answered = exec(q, ...args);
    const rows = Array.isArray(answered) ? answered : answered.toArray();
    let i = 0;
    /** @type {FixtureCursor} */
    const cursor = {
      [Symbol.iterator]() { return cursor; },
      next: () => {
        const value = rows[i];
        if (value === undefined) return { value: undefined, done: true };
        i++;
        return { value, done: false };
      },
      toArray: () => { const r = rows.slice(i); i = rows.length; return r; },
      one: () => {
        const only = rows[i];
        if (rows.length - i !== 1 || only === undefined) throw new Error("Expected exactly one result from SQL query");
        i++;
        return only;
      },
    };
    return cursor;
  };
}

/** The world: a project (olive owns it; bo and cy joined; quinn outside) whose published case edition holds F (resting on
 *  DOC), a live determination D of an act against two standards resting on F, the test profile active, and the layer-9
 *  modules, over storage shaped as workerd's (a cursor-answering `sql.exec`). `profiles` replaces the active profile
 *  list filings reads (ids or profile objects); actions reads record-core's setting, the test profile.
 *  `profiles` (ids or profiles, ProfileGiven) is left unstated under ARCH's decision "A conversion leaves unstated what a
 *  provider cannot yet take": the tests hand profiles spread from jurisdictions' `get` answer (`Profile | null`), which
 *  only a run-time check in each test could show to be a profile.
 *  @param {{profiles?: any, group?: string, signing?: boolean}} [options] */
export function world({ profiles = undefined, group = "test-group", signing = false } = {}) {
  const w = publicationWorld({ group });
  workerdShaped(w.st);
  for (const m of ["olive", "bo", "cy", "quinn"]) w.member(m);
  /* T50 (R60, R61): public-read reads a project's stake through project-roster's instance on the host (its R36), as the
     plane boots it: made with the record and migrated, so a project with no stake reads none, never undetermined */
  const roster = projectRosterOf(w.host, { record: w.record, membership: w.membership });
  roster.migrate();
  const proj = w.project("Parks", "olive");
  for (const m of ["bo", "cy"]) {
    const inv = w.membership.projectInvite({ projectId: proj, handle: `h_${m}`, by: "olive", viewer: V("olive") });
    if (inv && inv.ok === false) throw new Error(`fixture invite refused: ${JSON.stringify(inv)}`);
    const j = w.membership.projectJoin({ projectId: proj, by: m, viewer: V(m) });
    if (j && j.ok === false) throw new Error(`fixture join refused: ${JSON.stringify(j)}`);
  }
  w.doc(DOC, { fetched: false }); /* a member document: no receipt, so its capture is ungraded (R25; K2387) */
  attestedDoc(w, EVID);
  /* R33: the registry's entities (the real entities module): the Selectboard's office, the subject F concerns (its
     `subject_entity`) and another the chronology's set does not hold, through the world's connections (publication's
     fixture), the instance inquiry and events read */
  const ents = w.connections.entities;
  /* Left unstated under ARCH's decision "A conversion leaves unstated what a provider cannot yet take": connections
     answers its `entities` as its own EntitiesDep (`has`, `readEntity`), which names no `createEntity`, though the value
     it holds is entities' own instance. Waits on connections. */
  /** @type {any} */
  const registry = ents;
  /** @param {string} kind @param {string} label @returns {string} the entity's id */
  const entity = (kind, label) => {
    const r = registry.createEntity({ kind, label, note: "a subject the test registers", declaredBy: V("olive") });
    if (!r.ok) throw new Error(`fixture entity refused: ${JSON.stringify(r).slice(0, 300)}`);
    return r.entity_id;
  };
  const OFFICE = entity("office", "Selectboard, Port Ellery Selectboard");
  const SUBJECT = entity("fund", "the harbour works fund");
  const ELSEWHERE = entity("place", "the old quay");
  w.inquiry(F, { legs: [{ target: DOC }] });
  const fText = w.text(F);
  /* the TypeError reading `replace` of a missing text would raise */
  if (fText === null) throw new TypeError("Cannot read properties of null (reading 'replace')");
  w.promote(F, fText.replace(`id: ${F}\n`, `id: ${F}\nsubject_entity: ${SUBJECT}\n`)
    .replace("## Conclusion\n", "## Conclusion\n\nThe works order was let without the vote the bylaw requires.\n"));
  const pin = w.head(F);
  /** Edition `edition` of CASE, owned by the project, pinning F, ratified and published. @param {number} edition @returns {void} */
  const publishEdition = (edition) => {
    const roles = [{ target: F, version_sha: pin, edition }];
    w.prepare(CASE, edition, { project: proj, roles });
    const signed = w.signCase(CASE, edition, { project: proj, roster: roles.map((r) => ({ bundle_id: r.target, version_sha: r.version_sha, role: "load_bearing" })) });
    if (!signed.ok) throw new Error(`fixture case refused: ${JSON.stringify(signed)}`);
    const pub = w.signFinding(F, { edges: edition === 1 ? [{ to: DOC, kind: "cites", disclosure: "serve" }] : [] });
    if (!pub.ok) throw new Error(`fixture publish refused: ${JSON.stringify(pub)}`);
  };
  publishEdition(1);
  w.record.setSetting("jurisdiction_profiles", [PROFILE], V("olive"));
  const now = () => w.clock.now;
  const deps = { record: w.record, membership: w.membership, promotion: w.promotion, content: w.content, now };
  const standards = standardsOf(w.host, deps);
  standards.migrate();
  /* strength and reevaluation (which filings does not use) are reached through conformance's own factories. */
  /* `deps`' members written out where they are joined by others (the same members, in the same order, as spreading it) */
  const conformance = conformanceOf(w.host, { record: deps.record, membership: deps.membership, promotion: deps.promotion,
                                              content: deps.content, now: deps.now, inquiry: w.k, publication: w.p, standards });
  /* Left unstated under ARCH's decision "A conversion leaves unstated what a provider cannot yet take": consequences
     states the conformance it reads as its ConformanceReads, whose `determinationRead` answers its own Given, which
     conformance's real answer (a NoSuchDetermination among it) does not meet. Waits on consequences. */
  /** @type {any} */
  const conformanceRead = conformance;
  const consequences = consequencesModule(w.host, { record: deps.record, membership: deps.membership, promotion: deps.promotion,
                                                    content: deps.content, now: deps.now, conformance: conformanceRead,
                                                    provenance: w.prov, inquiry: w.k });
  const actions = actionsOf(w.host, { record: deps.record, membership: deps.membership, promotion: deps.promotion,
                                      content: deps.content, retrieval: null, conformance, now: () => Date.parse(w.clock.now) });
  /* the value promotion's fact `producingGroup` answers (publication's world registers its provider) */
  const groupRef = w.groupRef;
  /* R28–R32: filing-templates, and R30: local-facts, over the same profiles filings reads: the real modules, their
     active profiles (and any a test wrote) answered as filings is handed them, so a profile's template and a holiday
     entry's path name what they hold. */
  const filingTemplates = templatesOver(w, profiles);
  /* none (null) with no profiles given, when filings is handed none */
  const localFacts = profiles === undefined ? null : localFactsOver(w, profiles, now);
  /* attestation (layer 3, after provenance), the real one: every attestation a capture holds (its R7), R9's exhibits. */
  const attestation = attestationOf(w.host, { record: w.record, provenance: w.prov });
  /* R64: with `signing`, the host's own case-inputs is handed in, as the composition root's environment would have filings find it */
  const ci = signing ? caseInputsOf(w.host) : null;
  /* filings' parts: case-inputs when signing, and the profiles and local-facts when given, each added only then (the same
     members, in the same order, as spreading each in when present) */
  /** @type {FilingsDeps} */
  const filingsDeps = { record: w.record, publication: w.p, provenance: w.prov, attestation, content: w.content, now, filingTemplates };
  if (ci) filingsDeps.caseInputs = ci;
  if (profiles !== undefined) { filingsDeps.profiles = () => profiles; filingsDeps.localFacts = localFacts; }
  const f = filingsOf(w.host, filingsDeps);
  /** @type {string} content's id of the ledger's capture (content R1) */
  const evidenceCid = w.content.mint({ bundleId: EVID, captureSha: sha(`the text of ${EVID}`), extent: { kind: "document" },
                                       mintedBy: V("bo") }).content_id;
  /** @param {Obj} over the standard's parts, as standards' R1 takes them @returns {string} the standard's id */
  const declare = (over) => {
    /* standards R1 (DEC-88, STANDARD_NO_REASON): the declarer's words on why the group holds its government to it */
    const r = standards.standardDeclare({ text: [evidenceCid], reason: "The group holds the Selectboard to it.", author: V("olive"),
                                          viewer: V("olive"), ...over });
    if (!r.ok) throw new Error(`fixture standard refused: ${JSON.stringify(r).slice(0, 300)}`);
    return r.id;
  };
  const S1 = declare({ cite: "P.E.B.L. § 12", kind: "ordinance", issuer: "Port Ellery Selectboard", period: { from: "2020-01-01", to: "2030-12-31" } });
  const S2 = declare({ cite: "MCBC 2025-3", kind: "commitment", issuer: "Marlow County Commission", period: { from: null, to: null } });
  /* events (layer 5), the real one, on the same host: the act's event (conformance R25) and R33's timeline, whose
     "what we did" lane holds the sources the later modules registered on it (docket's, at its start) */
  const events = eventsOf(w.host);
  events.migrate();
  /** An event (events R6) of `kind`, attested by a dated fact `value` read from the capture `capture` (default the
   *  ledger's), concerning `concerns`; with `value` null, attested by the capture alone and so placed nowhere.
   *  @param {EventArgs} [args] @returns {string} the event's id */
  const makeEvent = ({ kind = "meeting", value = null, concerns = [], capture = sha(`the text of ${EVID}`), by = V("olive") } = {}) => {
    const fact = value === null ? null
      : events.recordDatedFact({ captureSha: capture, extent: { kind: "document" }, kind: "meeting", value, method: "read by a member", by });
    if (fact && !fact.ok) throw new Error(`fixture dated fact refused: ${JSON.stringify(fact).slice(0, 300)}`);
    const att = fact ? { datedFactId: fact.dated_fact.dated_fact_id } : { captureSha: capture, extent: { kind: "document" } };
    const r = events.createEvent({ kind, attestations: [att], concerns, by });
    if (!r.ok) throw new Error(`fixture event refused: ${JSON.stringify(r).slice(0, 300)}`);
    return r.event_id;
  };
  /* the act: the works order's adoption on 2026-03-02, an event the ledger attests (conformance R25) */
  const ACT_EVENT = makeEvent({ kind: "adoption", value: "2026-03-02" });
  const act = { event: ACT_EVENT, actor: { role: "Selectboard", body: "Port Ellery Selectboard" },
                evidence: [evidenceCid] };
  /** A determination by olive through conformance's R1 (every field `over` replaces); answers its id.
   *  @param {DetermineOver} [over] @returns {string} */
  const determine = (over = {}) => {
    const stds = over.standards || [{ standard: S1, outcome: "noncompliant" }, { standard: S2, outcome: "compliant" }];
    /** @type {DeterminationInput} */
    const input = { project: proj, act, findings: [F], standards: stds,
      rows: stds.map((s) => ({ standard: s.standard, requires: "a vote of the Selectboard", did: "let it without one",
                               reading: s.outcome === "compliant" ? "aligns" : "diverges", content: [evidenceCid] })),
      author: V("olive"), viewer: V("olive"), ...over };
    const r = conformance.determine(input);
    if (!r.ok) throw new Error(`fixture determination refused: ${JSON.stringify(r).slice(0, 500)}`);
    return r.id;
  };
  const D = determine();
  let n = 0;
  const x = {
    ...w, w, f, ci, attestation, events, ents, roster, OFFICE, SUBJECT, ELSEWHERE, ACT_EVENT,
    event: makeEvent, localFacts: f.localFacts, pr: publicReadOf(w.host, { publication: w.p }), proj, pin, actions, conformance, standards, consequences, groupRef, evidenceCid, S1, S2, D, declare,
    determine, publishEdition, act,
    /* the world's own reads, over the cursor */
    /* Its answer, the first row `sq` reads or else null, is left unstated under ARCH's decision "A conversion leaves
       unstated what a provider cannot yet take": the tests read a member of the row they know is there, which only a
       run-time check in each could show. */
    /** @param {string} sq @param {...unknown} a */
    row: (sq, ...a) => [...w.st.sql.exec(sq, ...a)][0] ?? null,
    /** @param {string} sq @param {...unknown} a @returns {FixtureRow[]} */
    rows: (sq, ...a) => [...w.st.sql.exec(sq, ...a)],
    /** @param {string} t a table's name @returns {FixtureValue | undefined} its row count */
    count: (t) => {
      const first = [...w.st.sql.exec(`SELECT COUNT(*) AS n FROM ${t}`)][0];
      /* the TypeError reading `n` of no row would raise */
      if (first === undefined) throw new TypeError("Cannot read properties of undefined (reading 'n')");
      return first.n;
    },
    /** @param {string[]} tables each table's rows, as JSON, by its name */
    snapshot: (tables) => Object.fromEntries(tables.map((t) => [t, JSON.stringify([...w.st.sql.exec(`SELECT * FROM "${t}"`)])])),
    /** A new action created by a member (throws when refused); answers its id. `o` as `actionMd`'s, over defaults;
     *  its governing laws are stated through actions' R18 act unless `laws: null`.
     *  @param {ActionDoc} [o] @returns {string} */
    action(o = {}) {
      const id = o.id || `ACTN-2026-${String(9000 + ++n)}-x`;
      /** @type {ActionDoc} */
      const doc = {
        kind: "bylaw_complaint", risk_tier: 1, state: "active",
        counterparty: { state: "named", role: "Selectboard", body: "Port Ellery Selectboard", level: "city" },
        clock: [{ text: "answer due", description: "the Selectboard answers", date: "2026-04-01", basis: "P.E.B.L. § 4", status: "pending" }],
        legs: [{ target: D, kind: "rests_on" }],
        state_history: [{ at: "2026-03-10T09:00:00Z", from: "planned", to: "active", reason: "opened" }], ...o };
      const r = w.promotion.promote({ bundleId: id, base: null, snapKey: `a${++n}`, author: V("olive"),
        files: [{ path: "bundle.md", text: actionMd(id, doc) }], meta: { object_type: "action" } });
      if (!r.ok) throw new Error(`fixture action refused: ${JSON.stringify(r).slice(0, 600)}`);
      if (o.laws !== null) {
        const l = actions.actionLaws({ target: id, laws: o.laws || [{ level: "city", citation: "P.E.B.L. § 4" }],
                                       author: V("olive"), viewer: V("olive") });
        if (!l.ok) throw new Error(`fixture laws refused: ${JSON.stringify(l).slice(0, 300)}`);
      }
      return id;
    },
    /** A member's revision of an action's bundle.md, `edit` taking and returning its text.
     *  @param {string} id @param {(text: string) => string} edit @returns {PromoteAnswer} */
    revise(id, edit) {
      const head = w.record.head(id);
      /* the TypeError reading `bundleSha` of a bundle not held would raise */
      if (head === null) throw new TypeError("Cannot read properties of null (reading 'bundleSha')");
      const base = head.bundleSha;
      const text = w.text(id);
      /* the TypeError `edit` raises reading its text where none is held (every edit replaces in it) */
      if (text === null) throw new TypeError("Cannot read properties of null (reading 'replace')");
      const r = w.promotion.promote({ bundleId: id, base, snapKey: `r${++n}`, author: V("olive"),
        files: [{ path: "bundle.md", text: edit(text) }], meta: { object_type: "action" } });
      if (!r.ok) throw new Error(`fixture revision refused: ${JSON.stringify(r).slice(0, 600)}`);
      return r;
    },
    /** @param {string} id */
    read: (id) => actions.actionRead({ id, viewer: MACHINE }),
    /** One of filings' ops (`filingsOps`), as the control plane sends it: its query (each member set as text, null and
     *  absent ones left out) and body.
     *  @param {FilingsOpName} name @param {{[param: string]: unknown}} [query] @param {unknown} [body] */
    op(name, query = {}, body = null) {
      const url = new URL(`http://do/${name}`);
      for (const [k, v] of Object.entries(query)) if (v != null) url.searchParams.set(k, String(v));
      return filingsOps(f, url, body)[name]();
    },
    /** A capture registered in the record (a filing's sent bytes, say), in `project` when one is named: its sha.
     *  @param {string} id @param {string} text @param {{project?: string | null, author?: string}} [options] @returns {string} */
    capture(id, text, { project = null, author = V("bo") } = {}) {
      const path = `snapshots/${id}.txt`;
      const res = w.promotion.promote({ bundleId: id, base: null, snapKey: `c-${id}`, author,
        files: [{ path: "bundle.md", text: infoMd(id, project) }, { path, text },
                { path: "data/provenance.json", text: JSON.stringify({ documents: [provDoc(path, text)] }) }],
        meta: { object_type: "information" }, register: [{ sha256: sha(text), path, encoding: "utf8", bytes: Buffer.byteLength(text) }] });
      if (!res.ok) throw new Error(`fixture capture refused: ${JSON.stringify(res).slice(0, 300)}`);
      return sha(text);
    },
    /** @param {string} [id] @returns {Profile | null} */
    profile: (id = PROFILE) => profileOf(id),
    /** A second filings over the same record and modules, `over` replacing any of them (a proxy of conformance or
     *  membership answering as that module's contract does, say); `profiles` as filings reads them, ids or profiles.
     *  `over` is left unstated under ARCH's decision "A conversion leaves unstated what a provider cannot yet take": the
     *  tests hand stand-ins and proxies (of conformance, attestation, standards, events, docket, consequences,
     *  action-holds, public-read) where filings' FilingsDeps states each provider's class, which no stand-in can be.
     *  @returns {Filings} */
    filingsWith(over = {}) {
      const ps = typeof over.profiles === "function" ? over.profiles() : profiles;
      return new Filings({ storage: w.st, record: w.record, host: w.host, membership: w.membership, publication: w.p,
                           provenance: w.prov, attestation, content: w.content, promotion: w.promotion, actions, conformance, standards,
                           consequences, now, filingTemplates: templatesOver(w, ps),
                           ...(ps !== undefined ? { localFacts: localFactsOver(w, ps, now) } : {}), ...over });
    },
  };
  return x;
}

/** The real local-facts on the world's storage, its active profiles `profiles` (ids or profile objects, as filings is
 *  handed them) in place of record-core's setting.
 *  @param {WorldParts} w @param {ProfileGiven[]} profiles @param {() => string} [now] @returns {LocalFacts} */
export function localFactsOver(w, profiles, now = () => w.clock.now) {
  const { record, get, own } = over(w, profiles);
  return new LocalFacts({ storage: w.st, record, membership: w.membership, get,
                          combine: (list) => combine(list.map((id) => own.get(id) || id)), now });
}

/** The real filing-templates on the world's storage (its tables and opaque-id seed made by its factory on the host),
 *  its active profiles `profiles` when given.
 *  @param {WorldParts} w @param {ProfileGiven[] | undefined} profiles @param {{reviewed?: boolean}} [options]
 *  @returns {FilingTemplates} */
export function templatesOver(w, profiles, { reviewed: rev = true } = {}) {
  filingTemplatesOf(w.host, { record: w.record, membership: w.membership });
  const { record, get } = profiles === undefined ? { record: w.record, get: profileOf } : over(w, profiles);
  return new FilingTemplates({ storage: w.st, record, membership: w.membership, jurisdictions: { get: rev ? reviewed(get) : get },
                               now: () => Date.parse(w.clock.now) });
}

/** filing-templates R15 (T45, K2851): a profile template is offered only with a named writer, public sources, a
 *  professional's `no_concerns` review and an approver other than its writer. The test profiles' templates carry the
 *  writer and approver; each read through here gains sources and a professional's review, as filing-templates' own
 *  fixture gives them (its `attributed`). `templatesOver(w, p, {reviewed: false})` reads them as they are. */
export const PRO_REVIEW = Object.freeze({ reviewer: "Dee Example", kind: "professional", organisation: "Marlow Commons Legal Society (test)",
                                          credential: "solicitor (test)", scope: "the whole text", outcome: "no_concerns", at: "2026-08-25" });
/** @param {ProfileReader} get */
function reviewed(get) {
  /** @param {Template} t */
  const fix = (t) => ({ ...t, sources: t.sources && t.sources.length ? t.sources : [{ citation: "P.E.B.L. § 1" }],
                        reviews: [...(t.reviews || []).filter((r) => r.kind !== "professional"), PRO_REVIEW] });
  return (/** @type {unknown} */ id) => {
    const p = get(id);
    if (!p || typeof p !== "object") return p;
    /* each kind with its template and templates fixed where it holds them (the same members, in the same order, as
       spreading each fixed one over the kind) */
    return { ...p, action_kinds: (p.action_kinds || []).map((k) => {
      const fixed = { ...k };
      if (k.template) fixed.template = fix(k.template);
      if (Array.isArray(k.templates)) fixed.templates = k.templates.map(fix);
      return fixed;
    }) };
  };
}

/* record-core with `profiles` as its active jurisdiction profiles, and the profiles' reader. */
/** @param {WorldParts} w @param {ProfileGiven[]} profiles */
function over(w, profiles) {
  /* each profile handed as an object, by its id (the same entries a filter of the objects and a map to pairs make) */
  /** @type {Map<unknown, Profile>} */
  const own = new Map(profiles.flatMap((p) => (p && typeof p === "object" ? [[p.id, p]] : [])));
  const ids = profiles.map((p) => (typeof p === "string" ? p : p.id));
  /** @type {ProfileReader} */
  const get = (id) => own.get(id) || profileOf(id);
  const record = new Proxy(w.record, { get: (t, k) => (k === "getSetting"
    ? (/** @type {unknown} */ key) => (key === "jurisdiction_profiles" ? ids : t.getSetting(key))
    : typeof t[k] === "function" ? t[k].bind(t) : t[k]) });
  return { record, get, own };
}

/** A profile template as `jurisdictions` R40 holds it: attributed, approved by another than its author.
 *  @param {string} id @param {string} use @param {string} text @param {{readonly [field: string]: unknown}} [over] members replacing the template's */
export const attributed = (id, use, text, over = {}) => ({
  id, version: 1, use, text, notes: "A test template.", authored_by: "Ada Example", contributors: [],
  reviews: [{ reviewer: "Dee Example", kind: "member", scope: "the whole text", outcome: "no_concerns", at: "2026-08-21" }],
  approved_by: "Cy Example", approved_at: "2026-09-01", basis: "TEST", ...over });

/* A document whose capture carries an RFC 3161 attestation and a co-archive locator, as `op=attest` records them. */
/** @param {WorldParts} w @param {string} id @returns {void} */
function attestedDoc(w, id) {
  const text = `the text of ${id}`, path = `snapshots/${id}.txt`;
  const doc = { ...provDoc(path, text),
    attestations: [{ kind: "rfc3161", service: "tsa.example", file: "snapshots/timestamp-aaaa.tsr", sha256: "ab".repeat(32) }],
    co_archive: { service: "archive.example", locator: "https://archive.example/x" },
    attestation_attempts: [{ service: "tsa.example", ok: true, attempted: "2026-09-27T01:00:00Z", token_sha256: "ab".repeat(32) }] };
  const res = w.promotion.promote({ bundleId: id, base: null, snapKey: `a-${id}`, author: V("bo"),
    files: [{ path: "bundle.md", text: infoMd(id) }, { path, text },
            { path: "data/provenance.json", text: JSON.stringify({ documents: [doc] }, null, 2) }],
    meta: { object_type: "information" }, register: [{ sha256: sha(text), path, encoding: "utf8", bytes: Buffer.byteLength(text) }] });
  if (!res.ok) throw new Error(`fixture attested doc refused: ${JSON.stringify(res).slice(0, 300)}`);
  w.prov.recordReceipt({ address: `https://example.org/${path}`, addressNorm: `example.org/${path}`, captureSha: sha(text),
                         retrieved: "2026-09-27T00:00:00Z" });
}

/** @param {string} id @param {string | null} [project] @returns {string} */
function infoMd(id, project = null) {
  return ["---", `id: ${id}`, "object_type: information", "schema: information@1", `title: "Document ${id}"`,
          ...(project ? [`project: ${project}`] : []),
          "current_state: collected", "prior_state: null", `created: "2026-09-27T00:00:00Z"`,
          `last_updated: "2026-09-27T00:00:00Z"`, "references: []", "state_history: []", "criticality: supporting",
          "---", "", "## Summary", "", "A document.", ""].join("\n");
}

/** @param {string} path @param {string} text */
function provDoc(path, text) {
  return { file: path, locator: `https://example.org/${path}`, retrieved: "2026-09-27T00:00:00Z",
           authority: "the publisher", authority_state: "determined", authority_basis: "named on the document",
           capture: { method: "acquire", grade: "B", actor_class: "session", sha256: sha(text), encoding: "utf8",
                      bytes: Buffer.byteLength(text) },
           origin: { kind: "named_request" } };
}

/* actions' read with R75's disclosures, R78's partners and R79's press terms added for the actions named (a stand-in
   until actions' job merges); every other field the real read's. */
/* `extra` (each action's added fields, by its id) is left unstated under ARCH's decision "A conversion leaves unstated
   what a provider cannot yet take": actions' `actionRead` states no answer, so the id it is read by is unknown. Waits on
   actions. */
/** @param {{actions: Actions}} x @returns {Actions} */
export function actionsWith(x, extra) {
  const real = x.actions;
  return new Proxy(real, { get: (t, k) => (k === "actionRead"
    ? (a) => { const r = t.actionRead(a); return r && r.ok && extra[r.id] ? { ...r, ...extra[r.id] } : r; }
    : typeof t[k] === "function" ? t[k].bind(t) : t[k]) });
}
