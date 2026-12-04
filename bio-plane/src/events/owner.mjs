/* events as a connection owner (R35; connection-grammar R2, R6–R9; K1469, K1470). Its kinds: took part (one per
   role), concerns, within and the event links (`precedes` among them since T48, R51), each evidentiary (every one is cited). `neighbours` answers an
   entity's or an event's connections in connection-grammar's shape, each with its evidence and both grade axes, valid at
   the event's own time, through the viewer's sight (R40), from the indexes on `event_participants (entity_id)`,
   `event_relations (from_event)`, `(to_event)` and `event_concerns (end_id)`; a connection to a use of a power carries its
   facet (R45). A hub is judged per kind against `hubBoundOf(kind)` (T36-14). It writes nothing and logs no reader.
   A page's other ends are read in pages too (T37-11): the events a page names are answered together, in a few queries,
   the first time a walk asks one of them, and every answer is kept only while the store is unchanged. */
import { validAt } from "../civil-time/index.mjs";
import { BOUNDS, LOWEST_GRADE, hubBoundOf } from "../connection-grammar/index.mjs";
import { BASIS_GRADES } from "../record-grammar/index.mjs";
import { word, hasWord, localize } from "../setup-words/index.mjs";

/** @import { Kernel, AttestationRow, RelationRow, UseFacet, When, EventsView } from './index.mjs' */
/** @import { KindDecl } from '../connection-grammar/index.mjs' */
/** @import { JsonValue } from '../record-core/index.mjs' */
/** @import { Undetermined, Refusal as CivilRefusal, Reason, When as CivilWhen } from '../civil-time/kinds.mjs' */

/* ---- the kinds this owner reads and answers ---- */

/** What `neighboursOf` reads of its argument (connection-grammar's `NeighboursArgs`); any other value reads as none of them.
 *  @typedef {{readonly node?: unknown, readonly kinds?: unknown, readonly at?: unknown, readonly page?: unknown, readonly viewer?: unknown}} Asked */
/** A connection's validity: the event's own time, or unstated (from and to null). @typedef {{from: string | null, to: string | null, precision: string, zone: string}} Validity */
/** A row of the took-part read. @typedef {{participant_id: number, event_id: string, entity_id: string, role: string, attestation_id: number, bundle_id: string | null}} PartRow */
/** A row of the concerns read. @typedef {{event_id: string, end_id: string}} ConcernRow */
/** A row of the links read: the relation and its attestation's bundle. @typedef {RelationRow & {bundle_id: string | null}} LinkRow */
/** An event's kind, as read for the use facet. @typedef {{event_id: string, kind: string}} KindRow */
/** A took-part candidate. @typedef {{type: "part", kind: string, eventId: string, row: PartRow}} PartCand */
/** A concerns candidate, with its event's first visible attestation. @typedef {{type: "concerns", kind: "event_concerns", eventId: string, row: ConcernRow, att: AttestationRow}} ConcernCand */
/** A within or event-link candidate. @typedef {{type: "link", kind: string, eventId: string, row: LinkRow}} LinkCand */
/** @typedef {PartCand | ConcernCand | LinkCand} Cand */
/** `validAt`'s answer when its validity throws: undetermined, with the error's message. @typedef {{undetermined: true, why: string}} Thrown */
/** A candidate's standing at the date asked: in, or undetermined (one out is no connection). @typedef {"in" | Undetermined | CivilRefusal | Thrown} Standing */
/** A live candidate: one valid at the date asked, or undetermined there; a node's set, kept between pages (`Kept.sets`).
 *  @typedef {Cand & {valid: Validity, v: Standing}} Live */
/** A source the connection cites, with its extent when it has one. @typedef {{source: string, extent?: JsonValue}} Evidence */
/** A connection's own part. @typedef {{id: string, from: string, to: string, kind: string, evidence: Evidence[], grade: {assertion: string | undefined, ends: [string | undefined, string | undefined]}}} ConnCore */
/** One connection in connection-grammar's shape (its `Connection`).
 *  @typedef {ConnCore & {owner: "events", valid: Validity, derived: null, use?: UseFacet, undetermined?: {why: Reason | string}}} OwnerItem */
/** A node's page of connections, or its hub (connection-grammar's `NeighboursAnswer`); kept between calls (`Kept.answers`).
 *  @typedef {{items: OwnerItem[], next?: number, hub?: {set_size: number, why: string}}} OwnerAnswer */
/** The read refused: no viewer was named (connection-grammar R7). @typedef {{refused: "VIEWER_MISSING", why: string}} ViewerMissing */
/** What one read asks, shared by its nodes. @typedef {{kinds: string[], at: unknown, viewer: unknown, view: EventsView, zone: string | null}} Ctx */

/* R54 (2): a kind's word is the design's by key, `label.connectionkinds.<kind>` (DEC-253) where the list holds one; else this
   module's own row of the list. It holds no English of its own. */
/** @param {string} kind @param {string} own @returns {string} */
const kindWord = (kind, own) => (hasWord(`label.connectionkinds.${kind}`) ? word(`label.connectionkinds.${kind}`) : own);
/** @type {ReadonlyMap<string, string>} each role's kind word, by role */
const ROLE_WORDS = new Map([
  ["actor", kindWord("event_actor", word("events.actor"))],
  ["organizer", kindWord("event_organizer", word("events.organizer"))],
  ["mover", kindWord("event_mover", word("events.mover"))],
  ["seconder", kindWord("event_seconder", word("events.seconder"))],
  ["voted", kindWord("event_voted", word("events.voted"))],
  ["present", kindWord("event_present", word("events.present"))],
  ["speaker", kindWord("event_speaker", word("events.speaker"))],
  ["sender", kindWord("event_sender", word("events.sender"))],
  ["recipient", kindWord("event_recipient", word("events.recipient"))],
  ["copied", kindWord("event_copied", word("events.copied"))],
  ["signatory", kindWord("event_signatory", word("events.signatory"))],
  ["decider", kindWord("event_decider", word("events.decider"))],
  ["author", kindWord("event_author", word("events.author"))],
  ["implementer", kindWord("event_implementer", word("events.implementer"))],
  ["party", kindWord("event_party", word("events.party"))],
  ["subject", kindWord("event_subject", word("events.subject.subject"))],
]);
/** @type {ReadonlyMap<string, string>} each event link's kind word, by link */
const LINK_WORDS = new Map([
  ["authorises", kindWord("event_authorises", word("events.authorises"))],
  ["answers", kindWord("event_answers", word("events.answers"))],
  ["amends", kindWord("event_amends", word("events.amends"))],
  ["reverses", kindWord("event_reverses", word("events.reverses"))],
  ["stated_cause", kindWord("event_stated_cause", word("events.stated_cause"))],
  ["within", kindWord("event_within", word("events.within"))],
  ["precedes", kindWord("event_precedes", word("events.precedes"))],
]);

/** R35: the kinds this owner registers (connection-grammar's `KindDecl`), each evidentiary: one per role, concerns, then
 *  within and the event links.
 *  @type {readonly KindDecl[]} */
export const OWNER_KINDS = Object.freeze([
  ...[...ROLE_WORDS].map(([role, text]) => ({ kind: `event_${role}`, word: text, class: "evidentiary" })),
  { kind: "event_concerns", word: kindWord("event_concerns", word("events.concerns")), class: "evidentiary" },
  ...[...LINK_WORDS].map(([k, text]) => ({ kind: `event_${k}`, word: text, class: "evidentiary" })),
]);
const ALL = OWNER_KINDS.map((k) => k.kind);
/** @param {unknown} g @returns {string | undefined} */
const grade = (g) => (typeof g === "string" && BASIS_GRADES.includes(g) ? g : LOWEST_GRADE);
/** @param {unknown} v @returns {v is Asked} */
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);

/* The validity of a connection: the event's own time (from and to its when), or unstated when it has none. */
/**
 * @param {When | "undetermined" | null | undefined} w the event's when as read (`WhenRead`'s), absent when none was read
 * @param {string | null} zone
 * @returns {Validity}
 */
function validOf(w, zone) {
  if (!w || w === "undetermined" || !w.zone || w.precision === "upper_bound")
    return { from: null, to: null, precision: "day", zone: (w && w !== "undetermined" && w.zone) || zone || "UTC" };
  return { from: w.value, to: w.value, precision: w.precision, zone: w.zone };
}
/** @param {readonly unknown[]} xs */
const marks = (xs) => xs.map(() => "?").join(",");
/** @param {string} n */
const isEvt = (n) => /^EVT-/.test(n);
/* `q(part)` over `ids` in slices of SLICE bound values (R56), the rows joined. */
/* R56: a statement binds at most 99 values (a Durable Object's SQLite allows 100); the slice leaves room for the fixed roles and links bound beside it. */
/** @type {number} */
export const SLICE = 50;
/**
 * @template I, R
 * @param {I[]} ids
 * @param {(part: I[]) => R[]} q
 * @returns {R[]}
 */
function inSlices(ids, q) {
  /** @type {R[]} */
  const out = [];
  for (let i = 0; i < ids.length; i += SLICE) out.push(...q(ids.slice(i, i + SLICE)));
  return out;
}

/** R35. A page costs its slice (T36-14, K2119): a node's set is first read as candidates (kind, event, the attestation's
 *  sight) in a few queries, each event's time read in bulk, so every kind's set is counted and judged against its own
 *  hub bound (`hubBoundOf`); grades, evidence and a use's facet are built only for the rows of the page asked.
 *  (T37-11) A walk reads a hub's page and then asks each event on it in turn: the events a page names are kept as one
 *  batch, and the first of them asked is answered with the whole batch, in the same few queries as one node. Answers
 *  and paged sets are kept only while `k.kept()` answers the same store (unchanged since, and outside any transaction);
 *  each answer equals the one the node asked alone would get, and is handed out as a copy.
 *  @param {Kernel} k
 *  @param {unknown} args connection-grammar's `NeighboursArgs`; any other value reads as none of its members
 *  @returns {OwnerAnswer | ViewerMissing} every node asked is answered (`answersFor` answers each node it is handed) */
export function neighboursOf(k, args) {
  /** @type {Asked} */
  const a = isObj(args) ? args : {};
  if (a.viewer === undefined || a.viewer === null || a.viewer === "")
    return { refused: "VIEWER_MISSING", why: word("duties.why.read_names_member") };
  const node = typeof a.node === "string" ? a.node : "";
  /** @type {string[]} */
  let kinds = ALL;
  if (Array.isArray(a.kinds)) { kinds = []; for (const x of /** @type {unknown[]} */ (a.kinds)) if (typeof x === "string" && ALL.includes(x)) kinds.push(x); }
  const start = typeof a.page === "number" && Number.isInteger(a.page) && a.page > 0 ? a.page : 0;
  const kept = typeof k.kept === "function" ? k.kept() : null;
  /* K5292: the governing zone is read from the store, so a walk reads it once while the store is unchanged */
  const zone = kept ? (kept.zone !== undefined ? kept.zone : (kept.zone = k.zone())) : k.zone();
  /** @type {Ctx} */
  const ctx = { kinds, at: a.at, viewer: a.viewer, view: k.view(), zone };
  if (!kept) return answered(answersFor(k, [node], ctx, start, null).get(node));
  const asked = JSON.stringify([kinds, a.at ?? null, a.viewer, ctx.zone]);
  /** @param {string} n @param {number} p */
  const key = (n, p) => `${asked}\u0000${n}\u0000${p}`;
  if (!kept.answers.has(key(node, start))) {
    const batch = start === 0 && kept.pending.get(node);
    const nodes = batch && batch.asked === asked ? batch.nodes.filter((n) => !kept.answers.has(key(n, 0))) : [node];
    for (const n of nodes) kept.pending.delete(n);
    if (!nodes.includes(node)) nodes.push(node);
    const got = answersFor(k, nodes, ctx, start, { sets: kept.sets, asked });
    for (const [n, ans] of got) {
      kept.answers.set(key(n, start), ans);
      /* the events this page names, asked together the first time a walk asks one of them */
      const ends = [...new Set((ans.items || []).flatMap((i) => [i.from, i.to]).filter((e) => e !== n && isEvt(e) && !kept.answers.has(key(e, 0))))];
      if (ends.length > 1) { const b = { asked, nodes: ends }; for (const e of ends) if (!kept.pending.has(e)) kept.pending.set(e, b); }
    }
  }
  return structuredClone(answered(kept.answers.get(key(node, start))));
}
/* The answer read back for the node asked, which `answersFor` has just set (never absent there). */
/** @param {OwnerAnswer | undefined} a @returns {OwnerAnswer} */
function answered(a) {
  if (a === undefined) throw new Error("events: the owner's read answered no node it was asked");
  return a;
}

/* The answers for `nodes` at page `start`, each as the node asked alone gets it. `keep`, when given, holds the paged
   sets (a set longer than one page, read once for all its pages). */
/**
 * @param {Kernel} k
 * @param {string[]} nodes
 * @param {Ctx} ctx
 * @param {number} start
 * @param {{sets: Map<string, Live[]>, asked: string} | null} keep
 * @returns {Map<string, OwnerAnswer>}
 */
function answersFor(k, nodes, ctx, start, keep) {
  /** @type {Map<string, Live[]>} */
  const sets = new Map([]);
  /** @type {string[]} */
  const fresh = [];
  for (const n of nodes) {
    const s = keep && keep.sets.get(`${keep.asked}\u0000${n}`);
    if (s) sets.set(n, s); else fresh.push(n);
  }
  for (const [n, s] of liveSets(k, fresh, ctx)) {
    sets.set(n, s);
    if (keep && s.length > BOUNDS.fanout) keep.sets.set(`${keep.asked}\u0000${n}`, s);
  }
  /** @type {Map<string, OwnerAnswer>} */
  const out = new Map([]);
  /** @type {[string, Live[], number][]} */
  const pages = [];
  for (const n of nodes) {
    const live = sets.get(n) ?? [];
    /* R35 (connection-grammar R6, R10; K2079): a hub is judged per kind, each kind against its own bound */
    /** @type {Map<string, number>} */
    const perKind = new Map([]);
    for (const c of live) perKind.set(c.kind, (perKind.get(c.kind) || 0) + 1);
    const over = [...perKind].filter(([kind, x]) => x > hubBoundOf(kind)).sort((p, q) => (p[0] < q[0] ? -1 : 1))[0];
    if (over) {
      out.set(n, { items: [], hub: { set_size: over[1], why: localize("events.owner.this_node_has_v1_connections", "this node has {v1} connections of the kind {v2}, more than that kind's bound of {hubBoundOf}; it is named, never expanded", { v1: String(over[1]), v2: String(over[0]), hubBoundOf: String(hubBoundOf(over[0])) }) } });
      continue;
    }
    pages.push([n, live.slice(start, start + BOUNDS.fanout), live.length]);
  }
  const build = builder(k, pages.flatMap((p) => p[1]), ctx);
  for (const [n, page, size] of pages) {
    /** @type {OwnerAnswer} */
    const ans = { items: page.map(build) };
    if (start + BOUNDS.fanout < size) ans.next = start + BOUNDS.fanout;
    out.set(n, ans);
  }
  return out;
}

/* Each node's set: its candidates (kind, event, the attestation's sight) in the order the set is paged (took part,
   concerns, then within and the event links), each valid at `at`; one out at `at` is no connection. */
/**
 * @param {Kernel} k
 * @param {string[]} nodes
 * @param {Ctx} ctx
 * @returns {Map<string, Live[]>}
 */
function liveSets(k, nodes, ctx) {
  /** @type {Map<string, Live[]>} */
  const out = new Map(nodes.map((n) => [n, []]));
  if (!nodes.length) return out;
  const { kinds, viewer, view, zone } = ctx;
  /** @type {Map<string, boolean>} */
  const seen = new Map([]);
  /** @param {string | null} bundleId */
  const sees = (bundleId) => { const key = bundleId ?? "\u0000"; if (!seen.has(key)) seen.set(key, k.sees(bundleId, viewer)); return seen.get(key); };
  const evs = nodes.filter(isEvt), ents = nodes.filter((n) => !isEvt(n));
  /** @type {Map<string, PartCand[]>} */
  const parts = new Map(nodes.map((n) => [n, []]));
  /** @type {Map<string, Map<string, ConcernRow>>} */
  const concerns = new Map(nodes.map(/** @returns {[string, Map<string, ConcernRow>]} */ (n) => [n, new Map([])]));
  /** @type {Map<string, ConcernCand[]>} each node's concerns candidates, when concerns are asked */
  const concernCands = new Map([]);
  /** @type {Map<string, Map<number, LinkCand>>} */
  const links = new Map(nodes.map(/** @returns {[string, Map<number, LinkCand>]} */ (n) => [n, new Map([])]));

  /* took part: an event node's participants, an entity node's events */
  const roles = kinds.filter((x) => x.startsWith("event_") && ROLE_WORDS.get(x.slice(6))).map((x) => x.slice(6));
  if (roles.length) {
    /** @type {["event_id" | "entity_id", string[]][]} */
    const byCol = [["event_id", evs], ["entity_id", ents]];
    for (const [col, list] of byCol)
      for (const p of inSlices(list, (part) => /** @type {PartRow[]} */ (k.rows(`SELECT p.participant_id, p.event_id, p.entity_id, p.role, p.attestation_id, x.bundle_id
                                  FROM event_participants p JOIN events e ON e.event_id = p.event_id AND e.alias_of IS NULL
                                  JOIN event_attestations x ON x.attestation_id = p.attestation_id
                                  WHERE p.${col} IN (${marks(part)}) AND p.superseded_by IS NULL AND p.role IN (${marks(roles)})
                                  ORDER BY p.participant_id`, ...part, ...roles))))
        if (sees(p.bundle_id)) parts.get(p[col])?.push({ type: "part", kind: `event_${p.role}`, eventId: p.event_id, row: p });
  }

  /* concerns: an event node's ends and the events concerning it; an entity node's events */
  if (kinds.includes("event_concerns")) {
    /** @param {"event_id" | "end_id"} col @param {string[]} list */
    const q = (col, list) => inSlices(list, (part) => /** @type {ConcernRow[]} */ (k.rows(`SELECT c.event_id, c.end_id FROM event_concerns c JOIN events e ON e.event_id = c.event_id
                                         AND e.alias_of IS NULL WHERE c.${col} IN (${marks(part)})`, ...part)));
    /** @type {ConcernRow[]} */
    const cs = [];
    for (const c of q("event_id", evs)) { cs.push(c); concerns.get(c.event_id)?.set(`${c.event_id}\u0000${c.end_id}`, c); }
    for (const c of q("end_id", nodes)) { cs.push(c); concerns.get(c.end_id)?.set(`${c.event_id}\u0000${c.end_id}`, c); }
    /* each concerning event's first visible attestation, read for all of them at once */
    /** @type {Map<string, AttestationRow>} */
    const first = new Map([]);
    const ids = [...new Set(cs.map((c) => c.event_id))];
    for (const x of inSlices(ids, (part) => /** @type {AttestationRow[]} */ (k.rows(`SELECT * FROM event_attestations WHERE event_id IN (${marks(part)}) AND serves='event' ORDER BY attestation_id`, ...part))))
      if (!first.has(x.event_id) && sees(x.bundle_id)) first.set(x.event_id, x);
    for (const [n, m] of concerns)
      concernCands.set(n, [...m.values()].sort((p, q) => (p.event_id < q.event_id ? -1 : p.event_id > q.event_id ? 1 : p.end_id < q.end_id ? -1 : p.end_id > q.end_id ? 1 : 0))
        .flatMap(/** @returns {ConcernCand[]} */ (c) => { const att = first.get(c.event_id); return att ? [{ type: "concerns", kind: "event_concerns", eventId: c.event_id, row: c, att }] : []; }));
  }

  /* within and the event links, an event node's, from both ends */
  const ls = kinds.filter((x) => LINK_WORDS.get(x.slice(6))).map((x) => x.slice(6));
  /** @type {("from_event" | "to_event")[]} */
  const linkCols = ["from_event", "to_event"];
  if (ls.length)
    for (const col of linkCols)
      for (const r of inSlices(evs, (part) => /** @type {LinkRow[]} */ (k.rows(`SELECT r.*, x.bundle_id FROM event_relations r JOIN event_attestations x ON x.attestation_id = r.attestation_id
                                  WHERE r.${col} IN (${marks(part)}) AND r.withdrawn_at IS NULL AND r.kind IN (${marks(ls)})`, ...part, ...ls))))
        if (sees(r.bundle_id)) links.get(r[col])?.set(Number(r.relation_id), { type: "link", kind: `event_${r.kind}`, eventId: r.from_event, row: r });

  /* each candidate's validity at `at`, from its event's time read in bulk */
  /** @type {Map<string, Cand[]>} */
  const cands = new Map(nodes.map((n) => [n, [...(parts.get(n) ?? []), ...(concernCands.get(n) ?? []),
    ...[...(links.get(n) ?? [])].sort((p, q) => p[0] - q[0]).map((x) => x[1])]]));
  const whens = k.whensRead([...cands.values()].flatMap((cs) => cs.map((c) => c.eventId)));
  /** @type {Map<string, "in" | "out" | Standing>} */
  const at = new Map([]);
  for (const [n, cs] of cands)
    for (const c of cs) {
      const valid = validOf(whens.get(c.eventId)?.when, zone);
      const vk = JSON.stringify(valid);
      if (!at.has(vk)) {
        /** @type {"in" | "out" | Standing} */
        let v;
        try { v = validAt({ valid: { from: valid.from, to: valid.to, precision: valid.precision, zone: valid.zone }, basis: null }, /** @type {CivilWhen} */ (ctx.at), { view }); } catch (e) { v = { undetermined: true, why: String(e instanceof Error && e.message || e) }; }
        at.set(vk, v);
      }
      const v = at.get(vk);
      if (v !== undefined && v !== "out") out.get(n)?.push({ ...c, valid, v });
    }
  return out;
}

/* The connection each candidate of the pages asked makes: grades, evidence and facets read for those rows only, in bulk. */
/**
 * @param {Kernel} k
 * @param {Live[]} rows
 * @param {Ctx} ctx
 * @returns {(c: Live) => OwnerItem}
 */
function builder(k, rows, ctx) {
  const { viewer } = ctx;
  const attIds = [...new Set(rows.flatMap((c) => (c.type !== "concerns" ? [Number(c.row.attestation_id)] : [])))];
  /** @type {Map<number, AttestationRow>} */
  const atts = new Map(inSlices(attIds, (part) => /** @type {AttestationRow[]} */ (k.rows(`SELECT * FROM event_attestations WHERE attestation_id IN (${marks(part)})`, ...part)))
    .map((x) => [Number(x.attestation_id), x]));
  /** @type {Set<string>} */
  const ends = new Set();
  for (const c of rows) { ends.add(c.eventId); if (c.type === "concerns" && isEvt(c.row.end_id)) ends.add(c.row.end_id);
                          if (c.type === "link") ends.add(c.row.to_event); }
  const gov = k.governingMany([...ends]);
  /** @type {Map<string, string | null>} */
  const evMemo = new Map([]);
  /** @param {string} eventId */
  const evGrade = (eventId) => {
    if (!evMemo.has(eventId)) {
      const g = gov.has(eventId) ? gov.get(eventId) : k.governing(eventId);
      const v = g ? null : k.visibleAttestations(eventId, viewer)[0];
      evMemo.set(eventId, g ? g.grade : v ? v.grade : null);
    }
    return evMemo.get(eventId);
  };
  /** @type {Map<string, string | null>} */
  const resMemo = new Map([]);
  /** @param {string} entityId @param {AttestationRow} x */
  const resolution = (entityId, x) => {
    const key = `${entityId}\u0000${x.capture_sha ?? ""}`;
    if (!resMemo.has(key)) resMemo.set(key, k.resolutionGrade(entityId, x));
    return resMemo.get(key);
  };
  const evIds = [...new Set(rows.map((c) => c.eventId))];
  const kindOf = new Map(inSlices(evIds, (part) => /** @type {KindRow[]} */ (k.rows(`SELECT event_id, kind FROM events WHERE event_id IN (${marks(part)})`, ...part))).map((e) => [e.event_id, e.kind]));
  /** @type {Map<string, UseFacet | null>} */
  const facets = new Map([]);
  /* R45: a connection to a use of a power carries the use's facet */
  /** @param {string} eventId */
  const useOf = (eventId) => {
    const kind = kindOf.get(eventId);
    if (kind === undefined || !["discretion", "waiver", "assessment"].includes(kind)) return null;
    if (!facets.has(eventId)) facets.set(eventId, k.facet(eventId, viewer));
    return facets.get(eventId);
  };
  /* the attestation is joined in the read that named it, so it is held: `atts` has it, and the fallback reads it again */
  /** @param {number} id @returns {AttestationRow} */
  const att = (id) => atts.get(Number(id)) ?? /** @type {AttestationRow} */ (k.one(`SELECT * FROM event_attestations WHERE attestation_id=?`, id));
  /** @param {AttestationRow} x @returns {Evidence[]} */
  const evidence = (x) => {
    /** @type {Evidence} */
    const ev = { source: x.capture_sha ? `capture:${x.capture_sha}` : `testimony:${x.attestation_id}` };
    if (x.extent) ev.extent = /** @type {JsonValue} stored by this module as JSON */ (JSON.parse(x.extent));
    return [ev];
  };
  return (c) => {
    /** @type {ConnCore} */
    let conn;
    if (c.type === "part") {
      const p = c.row, x = att(p.attestation_id);
      conn = { id: `events:${c.kind}:${p.participant_id}`, from: p.entity_id, to: p.event_id, kind: c.kind, evidence: evidence(x),
               grade: { assertion: grade(x.grade), ends: [grade(resolution(p.entity_id, x)), grade(evGrade(p.event_id))] } };
    } else if (c.type === "concerns") {
      const x = c.att, e = c.row;
      conn = { id: `events:event_concerns:${e.event_id}:${e.end_id}`, from: e.event_id, to: e.end_id, kind: "event_concerns", evidence: evidence(x),
               grade: { assertion: grade(x.grade), ends: [grade(evGrade(e.event_id)), grade(isEvt(e.end_id) ? evGrade(e.end_id) : x.grade)] } };
    } else {
      const r = c.row, x = att(r.attestation_id);
      conn = { id: `events:${c.kind}:${r.relation_id}`, from: r.from_event, to: r.to_event, kind: c.kind, evidence: evidence(x),
               grade: { assertion: grade(x.grade), ends: [grade(evGrade(r.from_event)), grade(evGrade(r.to_event))] } };
    }
    const use = useOf(c.eventId);
    return { ...conn, owner: "events", valid: c.valid, derived: null, ...(use ? { use: structuredClone(use) } : {}),
             ...(c.v === "in" ? {} : { undetermined: { why: c.v && c.v.why ? c.v.why : word("duties.why.undetermined_date_asked") } }) };
  };
}
