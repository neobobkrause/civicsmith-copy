/* people's interest checks (R22–R25; K1491, K1473): a check is DATA, a condition over held facts at two ends with a
   hop bound and a stated denominator, evaluated by computation (never a model run) into the checks' own result table.
   This file holds the condition grammar, the shipped checks and the evaluation of one person; it reads the record only
   through the readers it is handed (`lines`, `events`, `money`, `entities`) and writes nothing. A match is a fact about
   rows, never a judgment on a person (R29): its words are "Noticed", never "conflict". */
import { isHypothesisId } from "../record-grammar/index.mjs";
import { compare, span } from "../civil-time/index.mjs";
import { word, localize } from "../setup-words/index.mjs";
/** @import { Lines } from '../lines/index.mjs' */
/** @import { Events } from '../events/index.mjs' */
/** @import { Money } from '../money/index.mjs' */

/**
 * One end of a condition (R22): a line kind (optionally the counterparty's sector), an event role, or a money kind and
 * the side the person is on. Exactly one of `line`, `event_role` and `money` is named; `conditionError` says so.
 * @typedef {{ readonly line?: string, readonly sector?: string, readonly event_role?: string, readonly money?: string,
 *   readonly side?: MoneySide }} Selector
 */
/** The side of a money fact the person is on (R22). @typedef {"payer" | "payee"} MoneySide */
/**
 * How the two ends' counterparties are joined (R22): `"same"` (one counterparty), or a held line of one of `lines`'
 * kinds from the first (or the body it is post_in or part_of) to the second.
 * @typedef {"same" | { readonly lines: ReadonlyArray<string> }} Join
 */
/** "after, within n days" (R22). @typedef {{ readonly after: true, readonly within_days?: number }} Order */
/**
 * A check's condition (R22), as `conditionError` accepts it: two ends, their join, an order and a hop bound.
 * @typedef {{ readonly from: Selector, readonly to: Selector, readonly join: Join, readonly order?: Order | null,
 *   readonly hops?: number }} Condition
 * @bound hops: whole number, 0 to HOPS_MAX; order.within_days: whole number above zero
 */
/** A shipped check (R22, K1491): its name, condition and the set it counts against. @typedef {{ readonly name: string,
 *  readonly condition: Condition, readonly denominator: string }} ShippedCheck */
/**
 * The readers a check's evaluation reads the record through, and the sector test for a counterparty (R22).
 * @typedef {{ readonly lines: Lines, readonly events: Events, readonly money: Money,
 *   readonly sectorIs: (id: string, sector: string) => boolean }} Readers
 */
/** A row a match rests on: its owning module and its id as the owner answers it. @typedef {{ module: "lines" | "events" | "money",
 *  id: string | number | bigint | null }} RowRef */
/**
 * How one match was found (R23): the person, the person reached through (null for the person itself), the two facts'
 * rows, the hop lines walked, the join's lines, and the two counterparties.
 * @typedef {{ person: string, through: string | null, from: RowRef, to: RowRef, hops: RowRef[], join: RowRef[],
 *   from_counterparty: string, to_counterparty: string }} Derivation
 */
/** One match of a condition (R23): the person, every row it rests on, and its derivation.
 *  @typedef {{ person: string, rows: RowRef[], derivation: Derivation }} Match */
/** One person's evaluation (R23): whether the person holds a fact of the first end, and the matches.
 *  @typedef {{ has: boolean, matches: Match[] }} Evaluation */

/* R22: a hop goes only through these two line kinds, at most two hops. */
/** @type {ReadonlyArray<string>} */
export const HOP_KINDS = Object.freeze(["related_to", "associate_of"]);
/** @type {number} */
export const HOPS_MAX = 2;
/** @type {ReadonlyArray<MoneySide>} */
export const MONEY_SIDES = Object.freeze(/** @type {const} */ (["payer", "payee"]));
/* The machine's own stamp on the shipped checks (DEC-52). */
/** @type {string} */
export const CHECK_MACHINE = "class:daemon";

/* R22 (K1491): the shipped checks, the machine's own. The revolving door: a `holds` line to a government office or body,
   followed within two years by a `holds` line to an organisation that office (or the body it is part of) oversees or
   contracts with. */
/** @type {Condition} the revolving door's condition */
const REVOLVING_DOOR = {
  from: { line: "holds", sector: "government" },
  to: { line: "holds" },
  join: { lines: ["oversees", "contracts_with"] },
  order: { after: true, within_days: 730 },
  hops: 0,
};
/** @type {ReadonlyArray<ShippedCheck>} */
export const SHIPPED_CHECKS = Object.freeze([
  Object.freeze({
    name: "revolving door",
    condition: Object.freeze(REVOLVING_DOOR),
    denominator: word("people.persons_record_holds"),
  }),
]);

/** An object read member by member. @typedef {{ readonly [member: string]: unknown }} Members */
/** A list read entry by entry. @typedef {ReadonlyArray<unknown>} List */
/* Whether `v` is a string with something written in it; where its kind is needed, `typeof` narrows it beside. */
/** @param {unknown} v @returns {boolean} */
const filled = (v) => typeof v === "string" && v.trim() !== "";
/** @param {unknown} v @returns {v is Members} */
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
/** @param {unknown} v @returns {v is List} */
const isList = (v) => Array.isArray(v);

/* Every string inside a value, for R22's hypothesis refusal. */
/** @param {unknown} v @param {string[]} [out] @returns {string[]} */
function strings(v, out = []) {
  if (typeof v === "string") out.push(v);
  else if (isList(v)) v.forEach((x) => strings(x, out));
  else if (isObj(v)) Object.values(v).forEach((x) => strings(x, out));
  return out;
}

/**
 * R22 (K1467): the hypothesis id a check names, or null. A hypothesis is never a fact a check may rest on.
 * @param {...unknown} values any values, read for every string inside them
 * @returns {string | null}
 */
export function hypothesisNamed(...values) {
  for (const s of strings(values)) {
    for (const tok of s.split(/[^A-Za-z0-9-]+/)) if (tok && isHypothesisId(tok)) return tok;
  }
  return null;
}

/* One end's selector: a line kind (optionally the counterparty's sector), an event role, or a money kind and side. */
/** @param {unknown} sel @param {string} end @returns {string | null} */
function selectorError(sel, end) {
  if (!isObj(sel)) return `the condition's ${end} names a line kind, an event role or a money kind`;
  const forms = ["line", "event_role", "money"].filter((k) => sel[k] !== undefined);
  const [form] = forms;
  if (forms.length !== 1 || form === undefined) return `the condition's ${end} names exactly one of line, event_role or money`;
  if (!filled(sel[form])) return `the condition's ${end}.${form} is not a name`;
  if (form === "money" && !/** @type {ReadonlyArray<unknown>} */ (MONEY_SIDES).includes(sel.side)) return `the condition's ${end}.side is one of ${MONEY_SIDES.join(", ")}`;
  if (sel.sector !== undefined && (form !== "line" || !filled(sel.sector))) return `the condition's ${end}.sector is a sector, on a line end only`;
  return null;
}

/**
 * R22: the condition's shape, or the reason it is not one: null when `c` is a `Condition`. Pure.
 * @param {unknown} c
 * @returns {string | null}
 */
export function conditionError(c) {
  if (!isObj(c)) return "a condition is {from, to, join, order?, hops?}";
  for (const end of ["from", "to"]) { const e = selectorError(c[end], end); if (e) return e; }
  const j = c.join;
  if (!(j === "same" || (isObj(j) && isList(j.lines) && j.lines.length && j.lines.every(filled))))
    return localize("people.checks.join_shape", 'the condition\'s join is "same" (one counterparty) or {lines: [kinds]} (a line between the two counterparties)');
  if (c.order !== undefined && c.order !== null) {
    if (!isObj(c.order) || c.order.after !== true) return "the condition's order is {after: true, within_days?}";
    const days = c.order.within_days;
    if (days !== undefined && !(Number.isInteger(days) && typeof days === "number" && days > 0))
      return "the condition's order.within_days is a whole number of days above zero";
  }
  const hops = c.hops === undefined ? 0 : c.hops;
  if (!Number.isInteger(hops) || typeof hops !== "number" || hops < 0 || hops > HOPS_MAX)
    return `the condition's hops is a whole number from 0 to ${HOPS_MAX}, through ${HOP_KINDS.join(" or ")} only`;
  return null;
}

/** What a lines read is asked (lines R1's `linesOf`). @typedef {{ entity: unknown, kinds: ReadonlyArray<string>,
 *  direction?: "from", limit: number, viewer: string }} LinesAsk */
/** What a check reads of an events read's answer (events R27): its placed events and those placed nowhere, each read
 *  member by member. @typedef {{ readonly ok: boolean, readonly events: ReadonlyArray<Members>,
 *  readonly placed_nowhere: ReadonlyArray<Members> }} EventsRead */
/** The lines a lines read answers, none when it refuses. @param {Readers} readers @param {LinesAsk} ask */
const linesRead = (readers, ask) => {
  const r = readers.lines.linesOf(ask);
  if (!r || r.ok === false || !("lines" in r)) return [];
  return Array.isArray(r.lines) ? r.lines : [];
};
/** @param {unknown} p @returns {unknown} */
const partyEntity = (p) => (isObj(p) ? p.entity ?? null : typeof p === "string" ? p : null);
/** @param {unknown} roles @returns {unknown[]} */
const roleNames = (roles) => (isList(roles) ? roles.map((r) => (isObj(r) ? r.role : r)).filter(filled) : []);

/**
 * A fact at one end: the row it is, its counterparty, and its bounds as the owner holds them.
 * @typedef {{ row: { module: "lines" | "events" | "money", id: string }, counterparty: unknown, from: unknown, to: unknown,
 *   precision: unknown, zone: unknown }} Fact
 */
/* A fact at one end, as `{row: {module, id}, counterparty, from, to, precision, zone}`, the bounds as the owner holds them. */
/** @param {Readers} readers @param {string} entity @param {Selector} sel @param {string} viewer @returns {Fact[]} */
function factsAt(readers, entity, sel, viewer) {
  /** @type {Fact[]} */
  const out = [];
  if (sel.line !== undefined) {
    for (const l of linesRead(readers, { entity, kinds: [sel.line], direction: "from", limit: 500, viewer })) {
      if (l.withdrawn || l.from !== entity) continue;
      const to = l.to;
      if (sel.sector !== undefined && (typeof to !== "string" || !readers.sectorIs(to, sel.sector))) continue;
      const v = isObj(l.valid) ? l.valid : null;
      const id = l.line_id ?? null;
      if (typeof id !== "string" || !filled(id)) continue;
      out.push({ row: { module: "lines", id }, counterparty: to, from: (v && "from" in v ? v.from : undefined) ?? null,
                 to: (v && "to" in v ? v.to : undefined) ?? null, precision: (v && "precision" in v ? v.precision : undefined) || "day",
                 zone: (v && "zone" in v ? v.zone : undefined) || "UTC" });
    }
  } else if (sel.event_role !== undefined) {
    const r = readers.events.eventsFor({ entity, limit: 500, viewer });
    /* events answers its placed events and those placed nowhere together (events R27), or a refusal with neither */
    /** @type {EventsRead | null} */
    const read = r && "events" in r ? r : null;
    const placed = !read || read.ok === false ? [] : isList(read.events) ? read.events : [];
    for (const e of [...placed, ...(read && isList(read.placed_nowhere) ? read.placed_nowhere : [])]) {
      if (!roleNames(e.roles).includes(sel.event_role)) continue;
      /** @type {Members} */
      const w = isObj(e.when) ? e.when : {};
      /** @type {unknown} */
      const id = e.event_id ?? e.id ?? null;
      if (typeof id !== "string" || !filled(id)) continue;
      out.push({ row: { module: "events", id }, counterparty: id, from: w.start ?? null, to: w.end ?? w.start ?? null,
                 precision: w.precision || "day", zone: w.zone || "UTC" });
    }
  } else if (sel.money !== undefined) {
    const r = readers.money.moneyOf({ entity, kinds: [sel.money], limit: 500, viewer });
    for (const f of !r || ("ok" in r && r.ok === false) || !("facts" in r) ? [] : Array.isArray(r.facts) ? r.facts : []) {
      const payer = partyEntity(f.from), payee = partyEntity(f.to);
      const mine = sel.side === "payer" ? payer : payee;
      if (mine !== entity) continue;
      const p = isObj(f.period) ? f.period : null;
      /* money's facts always carry `fact_id` (its FactView; money's #view_ never writes an `id`). */
      /** @type {unknown} */
      const id = f.fact_id ?? null;
      if (typeof id !== "string" || !filled(id)) continue;
      out.push({ row: { module: "money", id }, counterparty: sel.side === "payer" ? payee : payer,
                 from: (p ? p.from : undefined) ?? null, to: (p ? p.to : undefined) ?? null,
                 precision: (p ? p.precision : undefined) || "day", zone: (p ? p.zone : undefined) || "UTC" });
    }
  }
  return out;
}

/* The persons `entity` reaches through at most `hops` related_to/associate_of lines, with the lines walked. */
/** @param {Readers} readers @param {string} entity @param {number} hops @param {string} viewer @returns {Map<string, RowRef[]>} */
function reach(readers, entity, hops, viewer) {
  /** @type {Map<string, RowRef[]>} */
  const seen = new Map([[entity, []]]);
  let frontier = [entity];
  for (let h = 0; h < hops; h++) {
    /** @type {string[]} */
    const next = [];
    for (const p of frontier) {
      for (const l of linesRead(readers, { entity: p, kinds: [...HOP_KINDS], limit: 500, viewer })) {
        if (l.withdrawn) continue;
        const a = l.from, b = l.to;
        const other = a === p ? b : a;
        if (typeof other !== "string" || !filled(other) || seen.has(other)) continue;
        seen.set(other, [...(seen.get(p) ?? []), { module: "lines", id: l.line_id ?? null }]);
        next.push(other);
      }
    }
    frontier = next;
  }
  return seen;
}

/* R22: the join of two counterparties: the same one, or a held line of the join's kinds from the first (or the body
   it is post_in or part_of, one step) to the second. Answers the rows it rests on, or null. */
/** @param {Readers} readers @param {unknown} cf @param {unknown} ct @param {Join} join @param {string} viewer @returns {RowRef[] | null} */
function joined(readers, cf, ct, join, viewer) {
  if (!filled(cf) || !filled(ct)) return null;
  if (join === "same") return cf === ct ? [] : null;
  /** @type {Array<[unknown, RowRef[]]>} */
  const starts = [[cf, []]];
  for (const l of linesRead(readers, { entity: cf, kinds: ["post_in", "part_of"], direction: "from", limit: 500, viewer }))
    if (!l.withdrawn) starts.push([l.to, [{ module: "lines", id: l.line_id ?? null }]]);
  for (const [s, via] of starts) {
    for (const l of linesRead(readers, { entity: s, kinds: join.lines, direction: "from", limit: 500, viewer })) {
      if (!l.withdrawn && l.to === ct) return [...via, { module: "lines", id: l.line_id ?? null }];
    }
  }
  return null;
}

/* R22: "after, within n days": the first fact's end before the second's start, and every reading of the gap within the
   bound. Anything civil-time does not settle is no match (never a guess). */
/** @param {Fact} f @param {Fact} t @param {Order | null | undefined} order @returns {boolean} */
function ordered(f, t, order) {
  if (!order) return true;
  if (typeof f.to !== "string" || !filled(f.to) || typeof t.from !== "string" || !filled(t.from)) return false;
  /* civil-time refuses (throws) a date-time whose precision or zone is not a string: no match, as the catch below answers */
  if (typeof f.precision !== "string" || typeof f.zone !== "string" || typeof t.precision !== "string" || typeof t.zone !== "string") return false;
  const a = { value: f.to, precision: f.precision, zone: f.zone }, b = { value: t.from, precision: t.precision, zone: t.zone };
  /** @type {boolean} */
  let before;
  try { before = compare(a, b) === "before"; } catch { return false; }
  if (!before) return false;
  const bound = order.within_days;
  if (bound === undefined) return true;
  /** @type {boolean} */
  let within;
  try { const s = span(a, b, { unit: "days" }); within = !!s && "max" in s && Number.isFinite(s.max) && s.max <= bound; } catch { return false; }
  return within;
}

/**
 * R23: one person's matches for one condition, each `{person, rows, derivation}`; `has` is true when the person holds a
 * fact of the first end (the denominator's set). Pure over the readers; writes nothing.
 * @param {Readers} readers
 * @param {string} person the person's entity id
 * @param {Condition} condition a condition `conditionError` accepts
 * @param {string} viewer the reader the facts are read as
 * @returns {Evaluation}
 */
export function evaluatePerson(readers, person, condition, viewer) {
  const fromFacts = factsAt(readers, person, condition.from, viewer);
  /** @type {Match[]} */
  const matches = [];
  if (!fromFacts.length) return { has: false, matches };
  const reached = reach(readers, person, condition.hops || 0, viewer);
  for (const [other, via] of reached) {
    const toFacts = factsAt(readers, other, condition.to, viewer);
    for (const f of fromFacts) {
      for (const t of toFacts) {
        if (f.row.module === t.row.module && f.row.id === t.row.id) continue;
        if (!ordered(f, t, condition.order)) continue;
        const cf = f.counterparty, ct = t.counterparty;
        const j = joined(readers, cf, ct, condition.join, viewer);
        /* a join is found only between two named counterparties (`joined`), so the second test refuses nothing more */
        if (j === null || typeof cf !== "string" || !filled(cf) || typeof ct !== "string" || !filled(ct)) continue;
        const rows = [f.row, ...via, t.row, ...j];
        matches.push({ person, rows, derivation: { person, through: other === person ? null : other, from: f.row,
          to: t.row, hops: via, join: j, from_counterparty: cf, to_counterparty: ct } });
      }
    }
  }
  return { has: true, matches };
}
