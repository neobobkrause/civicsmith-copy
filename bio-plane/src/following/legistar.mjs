/* following: which identifier a followed body is read by in Legistar, which client, and the addresses a tick reads
 * (R1, R2, R3, R18). Every name comes from the jurisdiction view (its `systems` and `identifier_schemes`), never from
 * code: the Web API's host shape is the publishing system's own address form (`legistar-reader` R1). Pure. */

/** @import { View, Pattern } from "../../../jurisdictions/types.mjs" */
/** @import { IdentifierView } from "../entities/index.mjs" */
/** @import { LegistarRow, JsonObject } from "../../../legistar-reader/index.mjs" */

/** R1: a Legistar system of the view: the origin with a system on the Web API's host, and its client. @typedef {{origin: string, client: string}} LegistarSystem */
/** R1: a scheme the view names for a Legistar body identifier, with its system's origin and client. @typedef {{scheme: string, origin: string, client: string}} BodyScheme */
/** R1: a body's Legistar identifier: its scheme, the body id and the client it is read at. @typedef {{scheme: string, id: number, client: string}} LegistarBodyId */

export const LEGISTAR_API_HOST = "webapi.legistar.com";
const API = `https://${LEGISTAR_API_HOST}/v1`;
const SITE = /^([a-z0-9-]+)\.legistar\d*\.com$/i;

/** @template T @param {T[] | null | undefined} v @returns {T[]} */
const list = (v) => (Array.isArray(v) ? v : []);
/** @param {Pattern | undefined} p @returns {RegExp | null} */
function compile(p) {
  if (!p || typeof p.re !== "string") return null;
  try { return new RegExp(p.re, typeof p.flags === "string" ? p.flags : ""); } catch { return null; }
}

/** R1, R18: the view's Legistar systems, each `{origin, client}`: an origin with a system on the Web API's host,
 *  whose client is the subdomain of the same origin's `<client>.legistar.com` site, admitted by the API system's own
 *  `path` (when it gives one) as `/v1/<client>/`. An origin whose client cannot be read so is left out.
 *  @param {View | null | undefined} view
 *  @returns {LegistarSystem[]} */
export function legistarSystems(view) {
  const systems = list(view && view.systems);
  /** @type {LegistarSystem[]} */
  const out = [];
  for (const api of systems) {
    if (!list(api.hosts).map((h) => String(h).toLowerCase()).includes(LEGISTAR_API_HOST)) continue;
    const path = compile(api.path);
    /** @type {Set<string>} */
    const clients = new Set();
    for (const s of systems) {
      if (s.origin !== api.origin) continue;
      for (const h of list(s.hosts)) { const m = SITE.exec(String(h)); if (m && m[1] !== undefined) clients.add(m[1].toLowerCase()); }
    }
    const ok = [...clients].filter((c) => !path || path.test(`/v1/${c}/`));
    if (ok.length === 1 && ok[0] !== undefined && !out.some((o) => o.origin === api.origin)) out.push({ origin: api.origin, client: ok[0] });
  }
  return out;
}

/** R1: the schemes the view names for a Legistar body identifier: `body` among its `entity_kinds`, issued by an
 *  origin of `legistarSystems`. Each `{scheme, origin, client}`.
 *  @param {View | null | undefined} view
 *  @returns {BodyScheme[]} */
export function bodySchemes(view) {
  const systems = legistarSystems(view);
  /** @type {BodyScheme[]} */
  const out = [];
  for (const s of list(view && view.identifier_schemes)) {
    if (!list(s.entity_kinds).includes("body")) continue;
    for (const o of list(s.systems)) {
      const sys = systems.find((x) => x.origin === o);
      if (sys) out.push({ scheme: s.scheme, origin: sys.origin, client: sys.client });
    }
  }
  return out;
}

/** R1: the body's Legistar identifier among its held identifiers (`entities.identifiersOf`): the first live one in a
 *  scheme of `bodySchemes`, as `{scheme, id, client}`, or null.
 *  @param {IdentifierView[] | null | undefined} identifiers
 *  @param {View | null | undefined} view
 *  @returns {LegistarBodyId | null} */
export function legistarBodyId(identifiers, view) {
  const schemes = bodySchemes(view);
  for (const i of list(identifiers)) {
    if (!i || ("withdrawn_at" in i && i.withdrawn_at) || i.withdrawn) continue;
    const s = schemes.find((x) => x.scheme === i.scheme);
    const id = i.normal ?? i.id ?? ("value" in i ? i.value : undefined);
    if (s && /^\d+$/.test(String(id))) return { scheme: s.scheme, id: Number(id), client: s.client };
  }
  return null;
}

/* A follow read back from its row may lack its client, body id or first day: each is written into the address as
   JavaScript writes it as text (`undefined`, `null`), as `encodeURIComponent` and a template string both do. */
/** @param {string | null} d @returns {string} */
const day = (d) => `datetime'${d}'`;
/** @param {string | undefined} s @returns {string} */
const enc = (s) => encodeURIComponent(`${s}`);

/* A period's bounds on a date field; an open period (no `until`) has no upper bound, so its address is stable. */
/** @param {string} field @param {string | null} from @param {string | null} to @returns {string} */
const within = (field, from, to) => `${field} ge ${day(from)}${to ? ` and ${field} le ${day(to)}` : ""}`;
/** R2: the events of a body for a period (`to` null when the follow names no end).
 *  @param {string | undefined} client absent is written as `undefined`
 *  @param {number | undefined} bodyId absent is written as `undefined`
 *  @param {string | null} from the period's first day; null is written as `null`
 *  @param {string | null} [to] the period's last day; absent or null is none
 *  @returns {string} */
export function eventsAddress(client, bodyId, from, to = null) {
  return `${API}/${enc(client)}/events?$filter=${enc(`EventBodyId eq ${bodyId} and ${within("EventDate", from, to)}`)}`;
}
/** R2: one meeting's items, and one item's votes; an id is written into the address as the reader read it.
 *  @type {(client: string | undefined, eventId: unknown) => string} */
export const itemsAddress = (client, eventId) => `${API}/${enc(client)}/events/${eventId}/eventitems`;
/** @type {(client: string | undefined, itemId: unknown) => string} */
export const votesAddress = (client, itemId) => `${API}/${enc(client)}/eventitems/${itemId}/votes`;
/** R2, R3: a body's matters for a period, and one matter's own address (R3's version is captured there).
 *  @param {string | undefined} client absent is written as `undefined`
 *  @param {number | undefined} bodyId absent is written as `undefined`
 *  @param {string | null} from the period's first day; null is written as `null`
 *  @param {string | null} [to] the period's last day; absent or null is none
 *  @returns {string} */
export function mattersAddress(client, bodyId, from, to = null) {
  return `${API}/${enc(client)}/matters?$filter=${enc(`MatterBodyId eq ${bodyId} and ${within("MatterIntroDate", from, to)}`)}`;
}
/** @type {(client: string | undefined, matterId: unknown) => string} */
export const matterAddress = (client, matterId) => `${API}/${enc(client)}/matters/${matterId}`;

/** R3: the enactment record of a matter row as `legistar-reader` reads it (its R10), the three fields compared.
 *  `{enactment_number, enactment_date, status}`, each as the reader read it, null where the row has none.
 *  @param {LegistarRow | null | undefined} row
 *  @returns {JsonObject} */
export function enactmentOf(row) {
  const f = (row && row.facts) || {};
  return { enactment_number: f.enactment_number ?? null, enactment_date: f.enactment_date ?? null, status: f.status ?? null };
}
