/* R6: the one path of a profile fact, and its parts. Pure; neither function throws.
 *
 *   <profile>/time_zone
 *   <profile>/time_zone/role=<role>,body=<body>   a counterparty's own zone (jurisdictions R74), apart from the profile's
 *   <profile>/time_zone/venue=<kind>              a kind's venue's own zone (jurisdictions R74)
 *   <profile>/holidays/<year>                     a holiday entry for every office
 *   <profile>/holidays/<year>/<offices>           one for the offices named: each `role=<role>` or `venue=<kind>`,
 *                                                 sorted and unique, joined by `,`
 *   <profile>/holidays/<year>/list=<name>[/<offices>]   an entry of a named closure list (jurisdictions R47), for every
 *                                                 office or for the offices named; never the office calendar's path
 *   <profile>/hours/role=<role>,body=<body>       a counterparty's hours (jurisdictions R24, R42)
 *   <profile>/hours/venue=<kind>                  the hours of a kind's venue (jurisdictions R25, R42)
 *
 * Every name is percent-encoded, so no name can forge a separator. A path carries its profile's id: facts and their
 * horizons are per jurisdiction profile, never per template (K921 Q7). `parseFactPath` accepts only the spelling
 * `factPath` gives, so the same fact always has one path. */

/** A value whose members this module reads one by one, each as any value.
 *  @typedef {{ readonly [key: string]: unknown }} Fields */
/** A list whose entries this module reads one by one, each as any value.
 *  @typedef {readonly unknown[]} Items */

/** An office of a fact (jurisdictions R24, R25, R43): a counterparty's `role` and `body`, or a venue's `kind`.
 *  @typedef {{ role: string, body: string } | { venue: string }} Office */

/** The parts of one profile fact's path (R6). `factPath` builds the path from them; `parseFactPath` answers them. The
 *  team's zone is `{team: true, fact: "time_zone"}`.
 *  @typedef {Object} FactParts
 *  @property {string} [profile]
 *  @property {string} fact
 *  @property {number} [year]
 *  @property {(string | Office)[]} [offices]
 *  @property {string} [list]
 *  @property {Office} [office]
 *  @property {boolean} [team] */

export const LOCAL_FACT_KINDS = Object.freeze(["holidays", "hours", "time_zone"]);

const PROFILE_RE = /^[a-z0-9][a-z0-9-]*$/;
const YEAR_RE = /^\d{4}$/;
const LIST_RE = /^[a-z][a-z0-9_]*$/;   // a closure list's name (jurisdictions R47)
const PATH_MAX = 1000;
/** R21: the path of the team's own time zone, a fact the team states whether or not a place profile is installed. */
export const TEAM_ZONE_PATH = "@team/time_zone";
/** @param {string} s @returns {string} */
const enc = (s) => encodeURIComponent(s);
/** @param {unknown} s @returns {s is string} */
const name = (s) => typeof s === "string" && s.trim() !== "" && s === s.trim();
/** @param {unknown} v @returns {v is Fields} */
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
/** @param {unknown} x @returns {x is Items} */
const isList = (x) => Array.isArray(x);

/* One office of a holiday entry's `offices` (jurisdictions R43): a counterparty's role, or `{venue: <kind>}`. */
/** @param {unknown} o @returns {string | null} */
function officeToken(o) {
  if (name(o)) return `role=${enc(o)}`;
  if (isObj(o) && Object.keys(o).length === 1 && name(o.venue)) return `venue=${enc(o.venue)}`;
  return null;
}

/** The key of an `offices` list as a path spells it: "" for an entry for every office (absent), else null when it is
 *  not a non-empty list of offices.
 *  @param {unknown} offices @returns {string | null} */
export function officesToken(offices) {
  if (offices === undefined || offices === null) return "";
  if (!isList(offices) || !offices.length) return null;
  const t = offices.map(officeToken);
  if (t.some((x) => x === null)) return null;
  return [...new Set(t)].sort().join(",");
}

/** The segment naming a holiday entry's closure list (R6, jurisdictions R47): "" for the office calendar (absent), else
 *  `list=<name>`, or null when it is not a list's name.
 *  @param {unknown} list @returns {string | null} */
export function listToken(list) {
  if (list === undefined || list === null) return "";
  return typeof list === "string" && LIST_RE.test(list) ? `list=${list}` : null;
}

/* The segment naming one office of an `hours` or office `time_zone` fact: a counterparty's `role` and `body`, or a
   venue's `kind`; null for anything else. */
/** @param {unknown} of @returns {string | null} */
function officeSegment(of) {
  if (!isObj(of)) return null;
  const keys = Object.keys(of).sort().join(",");
  if (keys === "body,role" && name(of.role) && name(of.body)) return `role=${enc(of.role)},body=${enc(of.body)}`;
  if (keys === "venue" && name(of.venue)) return `venue=${enc(of.venue)}`;
  return null;
}

/* The office a segment names, as `officeSegment` spells it, or null. */
/** @param {string} seg @returns {Office | null} */
function parseOfficeSegment(seg) {
  let m = /^role=([^,]+),body=([^,]+)$/.exec(seg);
  if (m) {
    const role = dec(m[1]), body = dec(m[2]);
    return role === null || body === null ? null : { role, body };
  }
  m = /^venue=([^,]+)$/.exec(seg);
  const v = m ? dec(m[1]) : null;
  return v === null || !m ? null : { venue: v };
}

/** R6: the path of one fact, or null when the parts name none.
 *  @param {unknown} parts @returns {string | null} */
export function factPath(parts) {
  try {
    if (isObj(parts) && parts.team === true)
      return parts.fact === "time_zone" && parts.profile === undefined && parts.office === undefined ? TEAM_ZONE_PATH : null;
    if (!isObj(parts)) return null;
    const profile = parts.profile, fact = parts.fact;
    if (typeof profile !== "string" || !PROFILE_RE.test(profile)) return null;
    /** @type {string | null} */
    let p = null;
    if (fact === "time_zone") {
      if (parts.office === undefined || parts.office === null) p = `${profile}/time_zone`;
      else {
        const o = officeSegment(parts.office);
        if (!o) return null;
        p = `${profile}/time_zone/${o}`;
      }
    } else if (fact === "holidays") {
      const y = typeof parts.year === "number" ? String(parts.year) : parts.year;
      if (typeof y !== "string" || !YEAR_RE.test(y)) return null;
      const l = listToken(parts.list);
      const o = officesToken(parts.offices);
      if (o === null || l === null) return null;
      p = `${profile}/holidays/${y}${l ? `/${l}` : ""}${o ? `/${o}` : ""}`;
    } else if (fact === "hours") {
      const o = officeSegment(parts.office);
      if (!o) return null;
      p = `${profile}/hours/${o}`;
    } else return null;
    return typeof p === "string" && p.length <= PATH_MAX ? p : null;
  } catch { return null; }
}

/** @param {string | undefined} s @returns {string | null} */
const dec = (s) => { if (s === undefined) return null; try { return decodeURIComponent(s); } catch { return null; } };

/** R6, R21: the parts of a path, or null when `factPath` would not give it (the team's zone: `{team: true, fact}`). Offices come back as the profile writes them:
 *  a role as its string, a venue as `{venue}`; a closure list as its name.
 *  @param {unknown} path @returns {FactParts | null} */
export function parseFactPath(path) {
  try {
    if (typeof path !== "string" || !path || path.length > PATH_MAX) return null;
    if (path === TEAM_ZONE_PATH) return { team: true, fact: "time_zone" };
    const seg = path.split("/");
    const profile = seg[0], fact = seg[1];
    if (typeof profile !== "string") return null;
    /** @type {FactParts | null} */
    let parts = null;
    if (fact === "time_zone" && seg.length === 2) parts = { profile, fact };
    else if (fact === "time_zone" && seg.length === 3) {
      const office = parseOfficeSegment(seg[2] ?? "");
      if (!office) return null;
      parts = { profile, fact, office };
    }
    else if (fact === "holidays" && seg.length >= 3 && seg.length <= 5) {
      parts = { profile, fact, year: Number(seg[2]) };
      let rest = seg.slice(3);
      const first = rest[0];
      if (rest.length && first !== undefined && first.startsWith("list=")) { parts.list = first.slice(5); rest = rest.slice(1); }
      if (rest.length > 1) return null;
      if (rest.length === 1) {
        const only = rest[0] ?? "";
        /** @type {(string | Office)[]} */
        const offices = [];
        for (const t of only.split(",")) {
          const m = /^(role|venue)=(.+)$/.exec(t);
          const v = m ? dec(m[2]) : null;
          if (v === null || !m) return null;
          offices.push(m[1] === "role" ? v : { venue: v });
        }
        parts.offices = offices;
      }
    } else if (fact === "hours" && seg.length === 3) {
      const office = parseOfficeSegment(seg[2] ?? "");
      if (!office) return null;
      parts = { profile, fact, office };
    } else return null;
    return factPath(parts) === path ? parts : null;
  } catch { return null; }
}
