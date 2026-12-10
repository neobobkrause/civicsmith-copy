/* civicsmith.org: Civicsmith's own website, a static Worker (site R1–R12). It serves the three generated pages
 * (`pages.mjs`, site/build.mjs; R9, R12) with the four deploy values put in place (R4–R7), and interface-assets' files
 * at their own paths (R8). It holds no accounts, reads no group's record, sends nothing anywhere and stores nothing
 * (R10). Every response carries the same headers (R6, R7, R8); a deploy value that is malformed answers 500, never a
 * page drawn from it. */
import { ASSET_FILES } from "../../bio-plane/src/interface-assets/index.mjs";
import { PAGES, PARTS } from "./pages.mjs";
/** @import { AssetFile } from "../../bio-plane/src/interface-assets/index.mjs" */

/**
 * A page the Worker draws (R1, R4, R13): the three pages, Teams at work with no team listed, and the 404 page.
 * @typedef {"home" | "start" | "groups" | "groupsEmpty" | "notFound"} PageName
 */
/**
 * The Worker's bindings (R4–R7): the four deploy values, each a text or, as wrangler's `vars` may hand it, JSON
 * already read. Each is checked on every request; any other binding is never read (R10).
 * @typedef {Object} SiteEnv
 * @property {unknown} [INSTALLER_ADDRESS] the released installer's first page, an `https:` address with no query or fragment (R7)
 * @property {unknown} [STEWARDS_ADDRESS] the stewards' email address (R6)
 * @property {unknown} [FEATURED_CASE] one published edition, as JSON (R5)
 * @property {unknown} [LISTED_GROUPS] the listed teams, a JSON list (R4)
 */
/**
 * One published edition the front page draws (R5), its texts as the deploy value gave them.
 * @typedef {Object} FeaturedCase
 * @property {string} href that edition's public page, `<origin>/app/published/<case>`
 * @property {string} case the edition's title
 * @property {number} edition
 * @property {string} group
 * @property {string} place
 * @property {string} signer
 * @property {string} date
 * @bound edition: a whole number, 1 or more
 */
/**
 * One listed team's row (R4).
 * @typedef {Object} ListedGroup
 * @property {string} name
 * @property {string} place
 * @property {string} focus
 * @property {string} href the team's own public page, an `https:` address
 * @property {number} cases its published cases
 * @property {number} editions its published editions, `cases` where the deploy value gives none
 * @property {string | null} latest the latest edition's date, where `editions` is more than `cases`; else null
 * @bound cases: a whole number, 1 or more; editions: a whole number, no fewer than cases
 */
/**
 * The four deploy values as checked (R4–R7); null where unset.
 * @typedef {Object} SiteConfig
 * @property {string | null} installer the installer's address (R7)
 * @property {string | null} stewards the stewards' email address (R6)
 * @property {FeaturedCase | null} featured (R5)
 * @property {ListedGroup[]} groups in the deploy value's order (R4)
 */
/**
 * A deploy value's FEATURED_CASE as read, before it is checked (R5).
 * @typedef {Object} FeaturedInput
 * @property {unknown} [address]
 * @property {unknown} [case]
 * @property {unknown} [title]
 * @property {unknown} [edition]
 * @property {unknown} [group]
 * @property {unknown} [place]
 * @property {unknown} [signer]
 * @property {unknown} [date]
 */
/**
 * One of LISTED_GROUPS as read, before it is checked (R4).
 * @typedef {Object} GroupInput
 * @property {unknown} [name]
 * @property {unknown} [place]
 * @property {unknown} [focus]
 * @property {unknown} [address]
 * @property {unknown} [cases]
 * @property {unknown} [editions]
 * @property {unknown} [latest]
 */

/** @type {{ readonly [path: string]: PageName }} */
const ROUTES = { "/": "home", "/start": "start", "/groups": "groups" };
const ICON_PATHS = new Set(["/favicon.svg", "/favicon.ico"]);
const ASSETS = "/app/assets/";
/** @type {{ readonly [name: string]: Readonly<AssetFile> }} interface-assets' files, read by a name a request gives */
const FILES = ASSET_FILES;
/**
 * The policy every response carries (R8): only the site's own files, and no script.
 * @type {string}
 */
export const CSP = "default-src 'self'; script-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

/** @type {{ readonly [c: string]: string }} */
const ENTITY = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
/**
 * @param {string | number} s
 * @returns {string}
 */
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ENTITY[c] ?? c);
/* Each {{slot}} of a generated template, filled with HTML already made safe; a slot left unfilled is a fault. */
/**
 * @param {string} template
 * @param {{ readonly [slot: string]: string }} values
 * @returns {string}
 */
function fill(template, values) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, /** @type {string} */ n) => {
    if (!(n in values)) throw new Error(`site: slot ${n} has no value`);
    return String(values[n]);
  });
}

/* The page's icon (K3390): the mark, the `i-mark` symbol of interface-assets' icons.svg, drawn in its accent colour on a
   square, served at /favicon.svg (and /favicon.ico, which browsers ask for unprompted). Derived from the served files,
   so the site holds no second copy of the mark (R9). */
/** @returns {string} */
function favicon() {
  const mark = /<symbol id="i-mark" viewBox="([^"]+)">([\s\S]*?)<\/symbol>/.exec(ASSET_FILES["icons.svg"].body);
  const accent = /--c-accent:\s*(#[0-9A-Fa-f]{3,8})\s*;/.exec(ASSET_FILES["civicsmith.css"].body);
  if (!mark || !accent) throw new Error("site: icons.svg has no i-mark, or civicsmith.css no --c-accent");
  const [, viewBox = "", symbol = ""] = mark;
  const [x = NaN, y = NaN, w = NaN, h = NaN] = viewBox.split(/\s+/).map(Number), side = Math.max(w, h);
  const box = [x - (side - w) / 2, y - (side - h) / 2, side, side].join(" ");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${symbol.replace(/class="f"/g, `fill="${accent[1]}"`)}</svg>`;
}
/**
 * The page's icon, served at /favicon.svg and /favicon.ico (R8; K3390): interface-assets' mark in its accent colour.
 * @type {string}
 */
export const FAVICON = favicon();

/* After a sentence's slot, the sentence's own full stop is dropped when what fills the slot already ends one (K3390). */
/**
 * @param {string} t
 * @param {string} slot
 * @param {string} value
 * @returns {string}
 */
const stopAfter = (t, slot, value) => (/[.!?]$/.test(value.replace(/<[^>]*>/g, "").trim()) ? t.replace(`{{${slot}}}.`, `{{${slot}}}`) : t);

/** A deploy value that is malformed (R4–R7): the Worker answers 500 and draws nothing from it. */
export class ConfigError extends Error {}
/**
 * @param {string} what
 * @returns {never}
 */
function bad(what) { throw new ConfigError(`site: ${what}`); }
/**
 * A deploy value's list as read, before each of its entries is checked (R4).
 * @typedef {unknown[]} DeployList
 */
/**
 * @param {unknown} v a deploy value, read from the Worker's own binding
 * @returns {v is DeployList}
 */
const isList = (v) => Array.isArray(v);
/**
 * @param {unknown} v
 * @returns {boolean}
 */
const unset = (v) => v === undefined || v === null || v === "";
/**
 * @param {unknown} v
 * @param {string} name
 * @returns {unknown}
 */
const json = (v, name) => {
  if (typeof v !== "string") return v;
  try { return JSON.parse(v); } catch { return bad(`${name} is not JSON`); }
};
/**
 * @param {unknown} v
 * @param {string} name
 * @returns {string}
 */
const text = (v, name) => (typeof v === "string" && v.trim() && !/[\u0000-\u001f]/.test(v) ? v : bad(`${name} is not a text`));
/**
 * @param {unknown} v
 * @param {string} name
 * @returns {number}
 */
const count = (v, name) => (typeof v === "number" && Number.isInteger(v) && v >= 1 ? v : bad(`${name} is not a count`));
/**
 * @param {unknown} v
 * @param {string} name
 * @param {{ bare?: boolean }} [options]
 * @returns {URL}
 */
function https(v, name, { bare = false } = {}) {
  /** @type {URL} */
  let u;
  let s = "";
  try { s = text(v, name); u = new URL(s); } catch { return bad(`${name} is not an address`); }
  if (u.protocol !== "https:" || u.username || u.password) bad(`${name} is not an https: address`);
  if (bare && (u.search || u.hash || s.includes("?") || s.includes("#"))) bad(`${name} carries a query or fragment`);
  return u;
}

/* The four deploy values (R4–R7), read and checked on every request; nothing about them is kept. */
/**
 * @param {SiteEnv} [env] absent is every value unset
 * @returns {SiteConfig}
 * @throws {ConfigError} when a value set is malformed
 */
export function config(env = {}) {
  const installer = unset(env.INSTALLER_ADDRESS) ? null : https(env.INSTALLER_ADDRESS, "INSTALLER_ADDRESS", { bare: true }).href;
  /** @type {string | null} */
  let stewards;
  if (unset(env.STEWARDS_ADDRESS)) stewards = null;
  else if (/^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(String(env.STEWARDS_ADDRESS))) stewards = String(env.STEWARDS_ADDRESS);
  else bad("STEWARDS_ADDRESS is not an email address");
  const f = unset(env.FEATURED_CASE) ? null : json(env.FEATURED_CASE, "FEATURED_CASE");
  /** @type {FeaturedCase | null} */
  let featured;
  if (f === null) featured = null;
  else {
    if (typeof f !== "object" || Array.isArray(f)) bad("FEATURED_CASE is not an edition");
    /** @type {FeaturedInput} the deploy value, read from the Worker's own binding */
    const e = f;
    const at = https(e.address, "FEATURED_CASE.address", { bare: true });
    const id = String(e.case ?? "");
    if (!/^[A-Za-z0-9._-]+$/.test(id)) bad("FEATURED_CASE.case is not a case id");
    featured = {
      href: `${at.origin}/app/published/${id}`, case: text(e.title, "FEATURED_CASE.title"), edition: count(e.edition, "FEATURED_CASE.edition"),
      group: text(e.group, "FEATURED_CASE.group"), place: text(e.place, "FEATURED_CASE.place"),
      signer: text(e.signer, "FEATURED_CASE.signer"), date: text(e.date, "FEATURED_CASE.date"),
    };
  }
  const g = unset(env.LISTED_GROUPS) ? [] : json(env.LISTED_GROUPS, "LISTED_GROUPS");
  if (!isList(g)) return bad("LISTED_GROUPS is not a list");
  const groups = g.map((x, i) => {
    const n = `LISTED_GROUPS[${i}]`;
    if (!x || typeof x !== "object") bad(`${n} is not a team`);
    /** @type {GroupInput} */
    const t = x;
    const cases = count(t.cases, `${n}.cases`), editions = count(t.editions ?? cases, `${n}.editions`);
    if (editions < cases) bad(`${n}.editions is fewer than its cases`);
    return {
      name: text(t.name, `${n}.name`), place: text(t.place, `${n}.place`), focus: text(t.focus, `${n}.focus`),
      href: https(t.address, `${n}.address`).href, cases, editions,
      latest: editions > cases ? text(t.latest, `${n}.latest`) : null,
    };
  });
  return { installer, stewards, featured, groups };
}

/**
 * @param {ListedGroup} g
 * @returns {string}
 */
function casesOf(g) {
  const t = g.editions > g.cases ? (g.cases === 1 ? PARTS.casesOne : PARTS.casesMany) : (g.cases === 1 ? PARTS.caseOne : PARTS.caseMany);
  return fill(t, { cases: String(g.cases), editions: String(g.editions), date: esc(g.latest ?? "") });
}

/**
 * One page's HTML with the deploy values put in place (R1–R7); Teams at work with no team listed is its empty state (R13).
 * @param {PageName} name
 * @param {SiteConfig} c
 * @returns {string}
 */
export function page(name, c) {
  const stewards = c.stewards === null ? PARTS.stewardsUnset : fill(PARTS.stewardsSet, { address: esc(c.stewards) });
  const installer = c.installer === null ? "" : ` href="${esc(c.installer)}"`;
  const f = c.featured;
  const featured = f === null ? "" : fill(PARTS.featured, {
    href: esc(f.href), case: esc(f.case), edition: esc(f.edition), group: esc(f.group), place: esc(f.place), signer: esc(f.signer), date: esc(f.date),
  });
  if (name === "groups" && !c.groups.length) name = "groupsEmpty";
  const rows = c.groups.map((g) => fill(PARTS.groupRow, { name: esc(g.name), place: esc(g.place), focus: esc(g.focus), href: esc(g.href), cases: casesOf(g) })).join("");
  return fill(stopAfter(PAGES[name], "stewards", stewards), { stewards, installer, featured, rows });
}

/**
 * @param {SiteConfig | null} c
 * @param {string} type
 * @returns {Headers}
 */
function headers(c, type) {
  const h = new Headers({
    "Content-Type": type, "Content-Security-Policy": CSP, "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff", "Cache-Control": "no-cache",
  });
  if (!c || c.stewards === null) h.set("X-Robots-Tag", "noindex");
  return h;
}

/**
 * @param {string} name
 * @returns {{ type: string, body: string | Uint8Array } | null}
 */
function asset(name) {
  const f = Object.hasOwn(FILES, name) ? FILES[name] : null;
  if (!f) return null;
  if (f.encoding !== "base64") return { type: f.type, body: f.body };
  const bin = atob(f.body), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return { type: f.type, body: bytes };
}

/**
 * The Worker (a Workers module's default export).
 * @type {{ fetch(request: Request, env: SiteEnv): Promise<Response> }}
 */
const worker = {
  async fetch(request, env) {
    const method = request.method;
    /** @type {SiteConfig} */
    let c;
    try { c = config(env); } catch (e) {
      if (!(e instanceof ConfigError)) throw e;
      return new Response(null, { status: 500, headers: headers(null, "text/plain") });
    }
    if (method !== "GET" && method !== "HEAD") {
      const h = headers(c, "text/plain");
      h.set("Allow", "GET, HEAD");
      return new Response(null, { status: 405, headers: h });
    }
    const path = new URL(request.url).pathname;
    const route = Object.hasOwn(ROUTES, path) ? ROUTES[path] : undefined;
    const a = path.startsWith(ASSETS) ? asset(path.slice(ASSETS.length)) : null;
    let status = 200, type = "text/html; charset=utf-8";
    /** @type {string | Uint8Array} */
    let body;
    if (route !== undefined) body = page(route, c);
    else if (ICON_PATHS.has(path)) { type = "image/svg+xml; charset=utf-8"; body = FAVICON; }
    else if (a) {
      type = a.type.startsWith("text/") || a.type === "image/svg+xml" ? `${a.type}; charset=utf-8` : a.type;
      body = a.body;
    } else { status = 404; body = page("notFound", c); }
    return new Response(method === "HEAD" ? null : body, { status, headers: headers(c, type) });
  },
};
export default worker;
