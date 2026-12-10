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

/** @import { Row, SqlValue } from "../record-core/index.mjs" */
/** @typedef {import("./time.mjs").When} When */
/* The jurisdiction view `validAt` reads; civil-time models it (its interface files do not yet surface the type, so this
   names it where civil-time holds it — reported to ARCH as a civil-time wait). */
/** @typedef {import("../civil-time/kinds.mjs").View} View */

/** The part of the instance's kernel (index.mjs) the connection owner reads.
 * @typedef {{
 *   rows: (q: string, ...a: SqlValue[]) => Row[],
 *   one: (q: string, ...a: SqlValue[]) => Row | null,
 *   zone: () => string | null,
 *   view: () => View,
 *   sees: (bundleId: string | null, viewer: unknown) => boolean,
 *   kept: () => KeptState | null,
 *   whensRead: (ids: string[]) => Map<string, { when: When | "undetermined" | null }>,
 *   governingMany: (ids: string[]) => Map<string, Row | null>,
 *   governing: (eventId: string) => Row | null,
 *   visibleAttestations: (eventId: string, viewer: unknown) => Row[],
 *   resolutionGrade: (entityId: string, x: Row) => unknown,
 *   facet: (eventId: string, viewer: unknown) => unknown,
 * }} OwnerKernel */
/** The per-store read cache a walk shares (index.mjs `#kept`).
 * @typedef {{ zone?: string | null, answers: Map<string, OwnerAnswer>, sets: Map<string, Candidate[]>,
 *   pending: Map<string, { asked: string, nodes: string[] }> }} KeptState */
/** @typedef {{ items: OwnerConnection[], next?: number, hub?: { set_size: number, why: string } }} OwnerAnswer */
/** @typedef {{ id: string, from: string, to: string, kind: string, evidence: { source: string, extent?: unknown }[], grade: { assertion: string, ends: string[] } }} Connection */
/** A connection as this owner answers it (R35): connection-grammar's shape with this owner's own fields — who owns it, its
 *  validity at the asked time, its derivation, and, for a use of a power (R45), the use's facet. @typedef {Connection & { owner: string, valid: unknown, derived: null, use?: unknown, undetermined?: { why: unknown } }} OwnerConnection */
/** The validity of a connection (civil-time). @typedef {{ from: string | null, to: string | null, precision: string, zone: string }} Validity */
/** One candidate connection gathered for a node before grades and evidence are built.
 * @typedef {{ type: "part" | "concerns" | "link", kind: string, eventId: string, row: Row, att?: Row, valid?: Validity, v?: unknown }} Candidate */
/** What a read carries down: the kinds asked, the time, the viewer, the view and the governing zone.
 * @typedef {{ kinds: string[], at: unknown, viewer: unknown, view: View, zone: string | null }} OwnerCtx */
/** @typedef {{ participant_id: number, event_id: string, entity_id: string, role: string, attestation_id: number, bundle_id: string | null }} ParticipantQRow */
/** @typedef {{ event_id: string, end_id: string }} ConcernQRow */
/** @typedef {{ attestation_id: number, event_id: string, bundle_id: string | null, grade: string | null, extent: string | null, capture_sha: string | null }} AttQRow */
/** @typedef {{ relation_id: number, from_event: string, to_event: string, kind: string, attestation_id: number, bundle_id: string | null, withdrawn_at: string | null }} RelationQRow */

/* R54 (2): a kind's word is the design's by key, `label.connectionkinds.<kind>` (DEC-253) where the list holds one; else this
   module's own row of the list. It holds no English of its own. */
/** @param {string} kind @param {string} own */
const kindWord = (kind, own) => (hasWord(`label.connectionkinds.${kind}`) ? word(`label.connectionkinds.${kind}`) : own);
const ROLE_WORDS = {
  actor: kindWord("event_actor", word("events.actor")),
  organizer: kindWord("event_organizer", word("events.organizer")),
  mover: kindWord("event_mover", word("events.mover")),
  seconder: kindWord("event_seconder", word("events.seconder")),
  voted: kindWord("event_voted", word("events.voted")),
  present: kindWord("event_present", word("events.present")),
  speaker: kindWord("event_speaker", word("events.speaker")),
  sender: kindWord("event_sender", word("events.sender")),
  recipient: kindWord("event_recipient", word("events.recipient")),
  copied: kindWord("event_copied", word("events.copied")),
  signatory: kindWord("event_signatory", word("events.signatory")),
  decider: kindWord("event_decider", word("events.decider")),
  author: kindWord("event_author", word("events.author")),
  implementer: kindWord("event_implementer", word("events.implementer")),
  party: kindWord("event_party", word("events.party")),
  subject: kindWord("event_subject", word("events.subject.subject")),
};
const LINK_WORDS = {
  authorises: kindWord("event_authorises", word("events.authorises")),
  answers: kindWord("event_answers", word("events.answers")),
  amends: kindWord("event_amends", word("events.amends")),
  reverses: kindWord("event_reverses", word("events.reverses")),
  stated_cause: kindWord("event_stated_cause", word("events.stated_cause")),
  within: kindWord("event_within", word("events.within")),
  precedes: kindWord("event_precedes", word("events.precedes")),
};

export const OWNER_KINDS = Object.freeze([
  ...Object.entries(ROLE_WORDS).map(([role, text]) => ({ kind: `event_${role}`, word: text, class: "evidentiary" })),
  { kind: "event_concerns", word: kindWord("event_concerns", word("events.concerns")), class: "evidentiary" },
  ...Object.entries(LINK_WORDS).map(([k, text]) => ({ kind: `event_${k}`, word: text, class: "evidentiary" })),
]);
const ALL = OWNER_KINDS.map((k) => k.kind);
/** @param {unknown} g @returns {string} */
const grade = (g) => (typeof g === "string" && BASIS_GRADES.includes(g) ? g : /** @type {string} */ (LOWEST_GRADE));
/** @param {unknown} v @returns {v is Record<string, unknown>} */
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);

/* The validity of a connection: the event's own time (from and to its when), or unstated when it has none. */
/** @param {When | "undetermined" | null | undefined} w @param {string | null} zone @returns {Validity} */
function validOf(w, zone) {
  if (!w || w === "undetermined" || !w.zone || w.precision === "upper_bound")
    return { from: null, to: null, precision: "day", zone: (w && w !== "undetermined" && w.zone) || zone || "UTC" };
  return { from: w.value, to: w.value, precision: w.precision, zone: w.zone };
}
/** @param {readonly unknown[]} xs */
const marks = (xs) => xs.map(() => "?").join(",");
/** @param {unknown} n */
const isEvt = (n) => /^EVT-/.test(String(n));
/* `q(part)` over `ids` in slices of SLICE bound values (R56), the rows joined. */
/* R56: a statement binds at most 99 values (a Durable Object's SQLite allows 100); the slice leaves room for the fixed roles and links bound beside it. */
export const SLICE = 50;
/** @template T @param {readonly SqlValue[]} ids @param {(part: SqlValue[]) => T[]} q @returns {T[]} */
function inSlices(ids, q) {
  /** @type {T[]} */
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
 *  each answer equals the one the node asked alone would get, and is handed out as a copy. */
/** @param {OwnerKernel} k @param {unknown} args */
export function neighboursOf(k, args) {
  const a = isObj(args) ? args : /** @type {Record<string, unknown>} */ ({});
  if (a.viewer === undefined || a.viewer === null || a.viewer === "")
    return { refused: "VIEWER_MISSING", why: word("duties.why.read_names_member") };
  const node = typeof a.node === "string" ? a.node : "";
  const kinds = Array.isArray(a.kinds) ? a.kinds.filter((x) => typeof x === "string" && ALL.includes(x)) : ALL;
  const start = typeof a.page === "number" && Number.isInteger(a.page) && a.page > 0 ? a.page : 0;
  const kept = typeof k.kept === "function" ? k.kept() : null;
  /* K5292: the governing zone is read from the store, so a walk reads it once while the store is unchanged */
  const zone = kept ? (kept.zone !== undefined ? kept.zone : (kept.zone = k.zone())) : k.zone();
  const ctx = { kinds, at: a.at, viewer: a.viewer, view: k.view(), zone };
  if (!kept) return answersFor(k, [node], ctx, start, null).get(node);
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
  return structuredClone(kept.answers.get(key(node, start)));
}

/* The answers for `nodes` at page `start`, each as the node asked alone gets it. `keep`, when given, holds the paged
   sets (a set longer than one page, read once for all its pages). */
/** @param {OwnerKernel} k @param {string[]} nodes @param {OwnerCtx} ctx @param {number} start
 *  @param {{ sets: Map<string, Candidate[]>, asked: string } | null} keep @returns {Map<string, OwnerAnswer>} */
function answersFor(k, nodes, ctx, start, keep) {
  /** @type {Map<string, Candidate[]>} */
  const sets = new Map();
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
  const out = new Map();
  /** @type {Array<[string, Candidate[], number]>} */
  const pages = [];
  for (const n of nodes) {
    const live = sets.get(n) ?? [];
    /* R35 (connection-grammar R6, R10; K2079): a hub is judged per kind, each kind against its own bound */
    /** @type {Map<string, number>} */
    const perKind = new Map();
    for (const c of live) perKind.set(c.kind, (perKind.get(c.kind) || 0) + 1);
    const over = [...perKind].filter(([kind, x]) => x > hubBoundOf(kind)).sort((p, q) => (p[0] < q[0] ? -1 : 1))[0];
    if (over) {
      out.set(n, { items: [], hub: { set_size: over[1], why: localize("events.owner.this_node_has_v1_connections", "this node has {v1} connections of the kind {v2}, more than that kind's bound of {hubBoundOf}; it is named, never expanded", { v1: String(over[1]), v2: String(over[0]), hubBoundOf: String(hubBoundOf(over[0])) }) } });
      continue;
    }
    pages.push([n, live.slice(start, start + BOUNDS.fanout), live.length]);
  }
  const build = builder(k, pages.flatMap((p) => p[1]), ctx);
  for (const [n, page, size] of pages)
    out.set(n, { items: page.map(build), ...(start + BOUNDS.fanout < size ? { next: start + BOUNDS.fanout } : {}) });
  return out;
}

/* Each node's set: its candidates (kind, event, the attestation's sight) in the order the set is paged (took part,
   concerns, then within and the event links), each valid at `at`; one out at `at` is no connection. */
/** @param {OwnerKernel} k @param {string[]} nodes @param {OwnerCtx} ctx @returns {Map<string, Candidate[]>} */
function liveSets(k, nodes, ctx) {
  /** @type {Map<string, Candidate[]>} */
  const out = new Map(nodes.map((n) => [n, []]));
  if (!nodes.length) return out;
  const { kinds, viewer, view, zone } = ctx;
  /** @type {Map<string, boolean>} */
  const seen = new Map();
  /** @param {string | null} bundleId */
  const sees = (bundleId) => { const key = bundleId ?? "\u0000"; if (!seen.has(key)) seen.set(key, k.sees(bundleId, viewer)); return seen.get(key); };
  const evs = nodes.filter(isEvt), ents = nodes.filter((n) => !isEvt(n));
  /** @type {Map<string, Candidate[]>} */
  const parts = new Map(nodes.map((n) => [n, []]));
  /** @type {Map<string, Map<string, ConcernQRow> | Candidate[]>} */
  const concerns = new Map(nodes.map((n) => [n, new Map()]));
  /** @type {Map<string, Map<number, Candidate>>} */
  const links = new Map(nodes.map((n) => [n, new Map()]));

  /* took part: an event node's participants, an entity node's events */
  const roles = kinds.filter((x) => x.startsWith("event_") && Object.prototype.hasOwnProperty.call(ROLE_WORDS, x.slice(6))).map((x) => x.slice(6));
  if (roles.length)
    for (const [col, list] of /** @type {Array<["event_id" | "entity_id", string[]]>} */ ([["event_id", evs], ["entity_id", ents]]))
      for (const p of inSlices(list, (part) => k.rows(`SELECT p.participant_id, p.event_id, p.entity_id, p.role, p.attestation_id, x.bundle_id
                                  FROM event_participants p JOIN events e ON e.event_id = p.event_id AND e.alias_of IS NULL
                                  JOIN event_attestations x ON x.attestation_id = p.attestation_id
                                  WHERE p.${col} IN (${marks(part)}) AND p.superseded_by IS NULL AND p.role IN (${marks(roles)})
                                  ORDER BY p.participant_id`, ...part, ...roles).map((row) => /** @type {ParticipantQRow} decodes a participants-join row (R2: own tables) */ (row))))
        if (sees(p.bundle_id)) parts.get(p[col])?.push({ type: "part", kind: `event_${p.role}`, eventId: p.event_id, row: p });

  /* concerns: an event node's ends and the events concerning it; an entity node's events */
  if (kinds.includes("event_concerns")) {
    /** @param {"event_id" | "end_id"} col @param {string[]} list @returns {ConcernQRow[]} */
    const q = (col, list) => inSlices(list, (part) => k.rows(`SELECT c.event_id, c.end_id FROM event_concerns c JOIN events e ON e.event_id = c.event_id
                                         AND e.alias_of IS NULL WHERE c.${col} IN (${marks(part)})`, ...part).map((row) => /** @type {ConcernQRow} decodes a concerns-join row (R2: own tables) */ (row)));
    /** @type {ConcernQRow[]} */
    const cs = [];
    for (const c of q("event_id", evs)) { cs.push(c); const m = concerns.get(c.event_id); if (m instanceof Map) m.set(`${c.event_id}\u0000${c.end_id}`, c); }
    for (const c of q("end_id", nodes)) { cs.push(c); const m = concerns.get(c.end_id); if (m instanceof Map) m.set(`${c.event_id}\u0000${c.end_id}`, c); }
    /* each concerning event's first visible attestation, read for all of them at once */
    /** @type {Map<string, AttQRow>} */
    const first = new Map();
    const ids = [...new Set(cs.map((c) => c.event_id))];
    for (const x of inSlices(ids, (part) => k.rows(`SELECT * FROM event_attestations WHERE event_id IN (${marks(part)}) AND serves='event' ORDER BY attestation_id`, ...part).map((row) => /** @type {AttQRow} decodes an event_attestations row (R2: own table) */ (row))))
      if (!first.has(x.event_id) && sees(x.bundle_id)) first.set(x.event_id, x);
    for (const [n, m] of concerns) {
      if (!(m instanceof Map)) continue;
      concerns.set(n, [...m.values()].sort((p, q) => (p.event_id < q.event_id ? -1 : p.event_id > q.event_id ? 1 : p.end_id < q.end_id ? -1 : p.end_id > q.end_id ? 1 : 0))
        .filter((c) => first.has(c.event_id)).map((c) => { const att = first.get(c.event_id); return { type: "concerns", kind: "event_concerns", eventId: c.event_id, row: c, ...(att ? { att } : {}) }; }));
    }
  }

  /* within and the event links, an event node's, from both ends */
  const ls = kinds.filter((x) => Object.prototype.hasOwnProperty.call(LINK_WORDS, x.slice(6))).map((x) => x.slice(6));
  if (ls.length)
    for (const col of /** @type {Array<"from_event" | "to_event">} */ (["from_event", "to_event"]))
      for (const r of inSlices(evs, (part) => k.rows(`SELECT r.*, x.bundle_id FROM event_relations r JOIN event_attestations x ON x.attestation_id = r.attestation_id
                                  WHERE r.${col} IN (${marks(part)}) AND r.withdrawn_at IS NULL AND r.kind IN (${marks(ls)})`, ...part, ...ls).map((row) => /** @type {RelationQRow} decodes an event_relations-join row (R2: own tables) */ (row))))
        if (sees(r.bundle_id)) links.get(r[col])?.set(Number(r.relation_id), { type: "link", kind: `event_${r.kind}`, eventId: r.from_event, row: r });

  /* each candidate's validity at `at`, from its event's time read in bulk */
  /** @type {Map<string, Candidate[]>} */
  const cands = new Map(nodes.map((n) => {
    const cc = concerns.get(n);
    return [n, [...(parts.get(n) ?? []), ...(Array.isArray(cc) ? cc : []),
      ...[...(links.get(n) ?? new Map())].sort((p, q) => p[0] - q[0]).map((x) => x[1])]];
  }));
  const whens = k.whensRead([...cands.values()].flatMap((cs) => cs.map((c) => c.eventId)));
  /** @type {Map<string, unknown>} */
  const at = new Map();
  for (const [n, cs] of cands)
    for (const c of cs) {
      const wr = whens.get(c.eventId);
      const valid = validOf(wr ? wr.when : null, zone);
      const vk = JSON.stringify(valid);
      if (!at.has(vk)) {
        let v;
        try { v = validAt({ valid, basis: null }, ctx.at, { view }); } catch (e) { v = { undetermined: true, why: String(e instanceof Error ? e.message : e) }; }
        at.set(vk, v);
      }
      const v = at.get(vk);
      if (v !== "out") out.get(n)?.push({ ...c, valid, v });
    }
  return out;
}

/* The connection each candidate of the pages asked makes: grades, evidence and facets read for those rows only, in bulk. */
/** @param {OwnerKernel} k @param {Candidate[]} rows @param {OwnerCtx} ctx @returns {(c: Candidate) => OwnerConnection} */
function builder(k, rows, ctx) {
  const { viewer } = ctx;
  const attIds = [...new Set(rows.filter((c) => c.type !== "concerns").map((c) => Number(c.row.attestation_id)))];
  /** @type {Map<number, AttQRow>} */
  const atts = new Map(inSlices(attIds, (part) => k.rows(`SELECT * FROM event_attestations WHERE attestation_id IN (${marks(part)})`, ...part))
    .map((row) => { const x = /** @type {AttQRow} decodes an event_attestations row (R2: own table) */ (row); return /** @type {[number, AttQRow]} */ ([Number(x.attestation_id), x]); }));
  /** @type {Set<string>} */
  const ends = new Set();
  for (const c of rows) {
    ends.add(c.eventId);
    if (c.type === "concerns") { const e = /** @type {ConcernQRow} */ (c.row); if (isEvt(e.end_id)) ends.add(e.end_id); }
    if (c.type === "link") { const r = /** @type {RelationQRow} */ (c.row); ends.add(r.to_event); }
  }
  const gov = k.governingMany([...ends]);
  /** @type {Map<string, unknown>} */
  const evMemo = new Map();
  /** @param {string} eventId */
  const evGrade = (eventId) => {
    if (!evMemo.has(eventId)) {
      const g = gov.has(eventId) ? gov.get(eventId) : k.governing(eventId);
      const v = g ? null : k.visibleAttestations(eventId, viewer)[0];
      evMemo.set(eventId, g ? g.grade : v ? v.grade : null);
    }
    return evMemo.get(eventId);
  };
  /** @type {Map<string, unknown>} */
  const resMemo = new Map();
  /** @param {string} entityId @param {AttQRow | Row} x */
  const resolution = (entityId, x) => {
    const key = `${entityId}\u0000${x.capture_sha ?? ""}`;
    if (!resMemo.has(key)) resMemo.set(key, k.resolutionGrade(entityId, /** @type {Row} */ (x)));
    return resMemo.get(key);
  };
  const evIds = [...new Set(rows.map((c) => c.eventId))];
  /** @type {Map<string, string>} */
  const kindOf = new Map(inSlices(evIds, (part) => k.rows(`SELECT event_id, kind FROM events WHERE event_id IN (${marks(part)})`, ...part))
    .map((e) => /** @type {[string, string]} */ ([String(e.event_id), String(e.kind)])));
  /** @type {Map<string, unknown>} */
  const facets = new Map();
  /* R45: a connection to a use of a power carries the use's facet */
  /** @param {string} eventId */
  const useOf = (eventId) => {
    if (!["discretion", "waiver", "assessment"].includes(kindOf.get(eventId) ?? "")) return null;
    if (!facets.has(eventId)) facets.set(eventId, k.facet(eventId, viewer));
    return facets.get(eventId);
  };
  /** @param {SqlValue} id @returns {AttQRow} */
  const att = (id) => /** @type {AttQRow} the page's attestations are gathered with it (R2: own table) */ (atts.get(Number(id)) ?? k.one(`SELECT * FROM event_attestations WHERE attestation_id=?`, id));
  /** @param {AttQRow} x */
  const evidence = (x) => [{ source: x.capture_sha ? `capture:${x.capture_sha}` : `testimony:${x.attestation_id}`,
                             ...(x.extent ? { extent: JSON.parse(x.extent) } : {}) }];
  return (c) => {
    /** @type {Connection} */
    let conn;
    if (c.type === "part") {
      const p = /** @type {ParticipantQRow} */ (c.row), x = att(p.attestation_id);
      conn = { id: `events:${c.kind}:${p.participant_id}`, from: p.entity_id, to: p.event_id, kind: c.kind, evidence: evidence(x),
               grade: { assertion: grade(x.grade), ends: [grade(resolution(p.entity_id, x)), grade(evGrade(p.event_id))] } };
    } else if (c.type === "concerns") {
      const x = /** @type {AttQRow} */ (c.att), e = /** @type {ConcernQRow} */ (c.row);
      conn = { id: `events:event_concerns:${e.event_id}:${e.end_id}`, from: e.event_id, to: e.end_id, kind: "event_concerns", evidence: evidence(x),
               grade: { assertion: grade(x.grade), ends: [grade(evGrade(e.event_id)), grade(isEvt(e.end_id) ? evGrade(e.end_id) : x.grade)] } };
    } else {
      const r = /** @type {RelationQRow} */ (c.row), x = att(r.attestation_id);
      conn = { id: `events:${c.kind}:${r.relation_id}`, from: r.from_event, to: r.to_event, kind: c.kind, evidence: evidence(x),
               grade: { assertion: grade(x.grade), ends: [grade(evGrade(r.from_event)), grade(evGrade(r.to_event))] } };
    }
    const use = useOf(c.eventId);
    const cv = c.v;
    return { ...conn, owner: "events", valid: c.valid, derived: null, ...(use ? { use: structuredClone(use) } : {}),
             ...(cv === "in" ? {} : { undetermined: { why: cv && typeof cv === "object" && "why" in cv && cv.why ? cv.why : word("duties.why.undetermined_date_asked") } }) };
  };
}
