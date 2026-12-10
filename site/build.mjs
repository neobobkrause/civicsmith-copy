/* site's generator (R9, R11, R12, R14; tests: site/test/site.test.mjs, "R9", "R11", "R12"). Run from the repository root:
 *   node site/build.mjs            writes site/src/pages.mjs
 *   node site/build.mjs --check    exits non-zero, naming the first difference, when site/src/pages.mjs is stale
 * It is not imported by the Worker, so it is not bundled. It reads the design's `SCR.site` at SITE_COMMIT from git
 * (mock-kit.js and mock-screens.js, evaluated in a sandbox), removes the mock's controls, makes the menu's links real,
 * puts the deploy values' slots in place of the mock's samples and placeholder (R4–R7), and draws every sentence as
 * setup-words' `word(key, vars)` for the keys in KEYS (R12): a drawn sentence no key holds stops the generation, so no
 * English is ever written here. The places ready now are read from the released `jurisdictions` profiles as data,
 * never imported (R11). The look is not generated here: the pages link interface-assets' files (R8, R9). */
import vm from "node:vm";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { word } from "../bio-plane/src/setup-words/index.mjs";
import { ASSETS_COMMIT } from "../bio-plane/src/interface-assets/index.mjs";

/**
 * An element of the small HTML tree `parse` builds: its tag, its attributes as written (entities decoded), its
 * children, and, set by `generate` on some, the text drawn in its place.
 * @typedef {Object} HtmlElement
 * @property {string} tag
 * @property {{ [name: string]: string }} attrs
 * @property {HtmlNode[]} kids
 * @property {string} [repl]
 */
/**
 * A node of that tree: a text (entities decoded) or an element.
 * @typedef {string | HtmlElement} HtmlNode
 */
/**
 * What `generate` makes: each page's HTML by its name (one per state of STATES, and `notFound`), and the parts the
 * Worker fills in at request time (named here; `render` writes every member of both).
 * @typedef {Object} Generated
 * @property {{ [name: string]: string }} pages
 * @property {GeneratedParts} parts
 */
/**
 * `generate`'s parts: the featured case's section, a listed group's row, the case counts' words and the stewards' two
 * forms, each with `{{name}}` slots the Worker fills.
 * @typedef {{ [name: string]: string, featured: string, groupRow: string, caseOne: string, casesOne: string, caseMany: string, casesMany: string, stewardsUnset: string, stewardsSet: string }} GeneratedParts
 */
/**
 * A key whose English a drawn text holds, with that English (placeholders as sentinels).
 * @typedef {{ key: string, en: string }} Match
 */
/**
 * A key's English as a pattern matching it at the start of a text.
 * @typedef {{ key: string, en: string, re: RegExp }} Pattern
 */

/** @type {string} the one design commit the pages are generated from, interface-assets' ASSETS_COMMIT (R16) */
export const SITE_COMMIT = ASSETS_COMMIT;
const ROOT = new URL("../", import.meta.url);
const SCREENS = "docs/development/ux-substrate/screens/";
const OUT = new URL("src/pages.mjs", import.meta.url);

/** Every key the site reads, with the placeholders each fills (R12). @type {Readonly<{ [key: string]: readonly string[] }>} */
export const KEYS = Object.freeze({
  "shell.mark": [], "screen.site.name": [],
  "screen.site.nav.home": [], "screen.site.nav.start": [], "screen.site.nav.groups": [],
  "screen.site.hold": [], "screen.site.line1": [], "screen.site.line2": [], "screen.site.start": [], "screen.site.seegroups": [],
  "screen.site.uses.head": [], "screen.site.uses.gather": [], "screen.site.uses.ask": ["example"], "screen.site.uses.ask.example": [],
  "screen.site.uses.weigh": [], "screen.site.uses.finding": [], "screen.site.uses.publish": [],
  "screen.site.gets.head": [], "screen.site.gets.copy": [], "screen.site.gets.check": [], "screen.site.gets.help": [], "screen.site.gets.free": [],
  "screen.site.not.head": [], "screen.site.not.side": [], "screen.site.not.legal": [], "screen.site.not.unsigned": [],
  "screen.site.onecase.head": [], "screen.site.onecase.title": ["case", "edition"], "screen.site.onecase.meta": ["group", "place", "signer", "date"],
  "screen.site.onecase.open": [],
  "screen.site.member.head": [], "screen.site.member.where": [],
  "screen.site.questions.head": [], "screen.site.questions.write": ["address"], "screen.site.questions.unset": [],
  "screen.site.start.lede": [], "screen.site.fit.head": [], "screen.site.fit.what": [],
  "screen.site.need.head": [], "screen.site.need.cloudflare": [], "screen.site.need.time": [], "screen.site.need.nothing": [],
  "screen.site.hold.head": [], "screen.site.hold.what": [],
  "screen.site.steps.head": [], "screen.site.steps.name": ["places"], "screen.site.steps.name.noplace": [], "screen.site.steps.permission": [], "screen.site.steps.install": [],
  "screen.site.steps.claim": [], "screen.site.steps.setup": [], "screen.site.steps.invite": [],
  "screen.site.costs.head": [], "screen.site.costs.what": [], "screen.site.create": [], "screen.site.back": [],
  "screen.site.groups.lede": [], "screen.site.groups.listing": [], "screen.site.groups.none": [], "site.groups.rule": [], "site.groups.rule.head": [], "site.groups.rule.text": [],
  "screen.site.groups.visit": [],
  "screen.site.groups.case.one": [], "screen.site.groups.cases.one": ["editions", "date"],
  "screen.site.groups.case.many": ["cases"], "screen.site.groups.cases.many": ["cases", "editions", "date"],
  "screen.site.notfound": [],
});

/** The design's states, the page each becomes and its path (R1). @type {Readonly<{ [state: string]: readonly [string, string] }>} */
export const STATES = Object.freeze({ a: ["home", "/"], b: ["start", "/start"], c: ["groups", "/groups"], d: ["groupsEmpty", "/groups"] });

// ---- the design, read at SITE_COMMIT ----

/**
 * The design's `SCR.site({}).main` at `commit`: the mock's HTML.
 * @param {string} [commit]
 * @returns {string}
 */
export function designMain(commit = SITE_COMMIT) {
  const ctx = vm.createContext({});
  for (const f of ["mock-kit.js", "mock-screens.js"]) {
    const src = execFileSync("git", ["-C", ROOT.pathname, "show", `${commit}:${SCREENS}${f}`], { encoding: "utf8", maxBuffer: 1 << 26 });
    vm.runInContext(src, ctx, { filename: f });
  }
  return vm.runInContext("SCR.site({})", ctx).main;
}

// ---- a small HTML tree, enough for the mock's own markup ----

const VOID = new Set(["use", "br", "img", "input", "meta", "link", "path", "circle"]);
/** @type {{ readonly [name: string]: string }} */
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", apos: "'", nbsp: " " };
/** @param {string} s @returns {string} */
const unent = (s) => s.replace(/&(#\d+|#x[0-9a-f]+|\w+);/gi, (/** @type {string} */ m, /** @type {string} */ e) => ENT[e] ?? (e[0] === "#" ? String.fromCodePoint(e[1] === "x" ? parseInt(e.slice(2), 16) : +e.slice(1)) : m));
/** @type {{ readonly [c: string]: string }} */
const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
/**
 * `s` as `String` writes it, with `&`, `<`, `>` and `"` written as entities.
 * @param {unknown} s
 * @returns {string}
 */
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ESC[c] ?? c);

/**
 * The tree of `html`, under a `#root` element; a closing tag that closes another element, or an element left open, throws.
 * @param {string} html
 * @returns {HtmlElement}
 */
export function parse(html) {
  /** @type {HtmlElement} */
  const root = { tag: "#root", attrs: {}, kids: [] };
  /** @type {HtmlElement[]} */
  const stack = [root];
  const re = /<(\/?)([a-zA-Z][\w-]*)((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>|([^<]+)/g;
  /** @type {RegExpExecArray | null} */
  let m;
  while ((m = re.exec(html))) {
    const top = stack[stack.length - 1] ?? root; // the stack always holds root
    if (m[5] !== undefined) { top.kids.push(unent(m[5])); continue; }
    const [, close, tag = "", rawAttrs = "", self] = m; // groups 2 and 3 always take part here
    if (close) {
      if (top.tag !== tag) throw new Error(`site build: </${tag}> closes <${top.tag}>`);
      stack.pop(); continue;
    }
    /** @type {{ [name: string]: string }} */
    const attrs = {};
    for (const a of rawAttrs.matchAll(/([^\s=>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) attrs[String(a[1])] = unent(a[2] ?? a[3] ?? a[4] ?? "");
    /** @type {HtmlElement} */
    const el = { tag, attrs, kids: [] };
    top.kids.push(el);
    if (!self && !VOID.has(tag)) stack.push(el);
  }
  if (stack.length !== 1) throw new Error(`site build: <${stack[stack.length - 1]?.tag}> is not closed`);
  return root;
}

/** @param {{ attrs: { readonly [name: string]: string } }} el @returns {string[]} */
const classes = (el) => (el.attrs.class || "").split(/\s+/).filter(Boolean);
/** @param {HtmlNode} n @returns {string} */
const textOf = (n) => (typeof n === "string" ? n : n.kids.map(textOf).join(""));
/** @param {string} s @returns {string} */
const norm = (s) => s.replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim();
/**
 * Every element under `n` (`n` itself included) that `pred` holds true of, in document order, appended to `out`.
 * @param {HtmlNode} n
 * @param {(el: HtmlElement) => unknown} pred
 * @param {HtmlElement[]} [out]
 * @returns {HtmlElement[]}
 */
export function find(n, pred, out = []) {
  if (typeof n === "string") return out;
  if (pred(n)) out.push(n);
  for (const k of n.kids) find(k, pred, out);
  return out;
}
/**
 * The first of `found`; a design that lacks it stops the generation.
 * @template T
 * @param {readonly T[]} found
 * @param {string} what
 * @returns {T}
 */
function first(found, what) {
  const e = found[0];
  if (e === undefined) throw new Error(`site build: the design has no ${what}`);
  return e;
}

// ---- words: every drawn sentence is a key's (R12) ----

/** @param {string} name @returns {string} */
const SENT = (name) => `\u0001${name}\u0001`;
/**
 * The placeholders `key` fills; a key KEYS lacks throws.
 * @param {string} key
 * @returns {readonly string[]}
 */
function namesOf(key) {
  const names = KEYS[key];
  if (!names) throw new Error(`site build: ${key} is not one of KEYS`);
  return names;
}
/**
 * The vars that fill each placeholder of `key` with its sentinel.
 * @param {string} key
 * @returns {Readonly<{ [name: string]: string }>}
 */
const slotsOf = (key) => Object.fromEntries(namesOf(key).map(/** @returns {[string, string]} */ (n) => [n, SENT(n)]));
/**
 * word(key) with each placeholder named by `fill`: a string is drawn as given (already HTML), absent names stay slots.
 * @param {string} key
 * @param {{ readonly [name: string]: string }} [fill]
 * @returns {string}
 */
export function words(key, fill = {}) {
  if (!(key in KEYS)) throw new Error(`site build: ${key} is not one of KEYS`);
  const vars = slotsOf(key);
  return esc(word(key, vars)).replace(/\u0001(\w+)\u0001/g, (/** @type {string} */ _, /** @type {string} */ n) => (n in fill ? `${fill[n]}` : `{{${n}}}`));
}
/**
 * The keys' English as patterns, longest first, so a drawn text is matched to the key whose sentence it is.
 * @returns {Pattern[]}
 */
function patterns() {
  return Object.keys(KEYS).map((key) => {
    const vars = slotsOf(key);
    const en = norm(word(key, vars));
    const src = en.split(/\u0001\w+\u0001/).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("(.+?)");
    return { key, en, re: new RegExp(`^${src}(?= |$)`) };
  }).sort((a, b) => b.en.length - a.en.length);
}
/**
 * The keys whose sentences, joined by spaces, are exactly `text`; null when none.
 * @param {string} text
 * @param {readonly Pattern[]} pats
 * @returns {Match[] | null}
 */
function matchText(text, pats) {
  if (text === "") return [];
  for (const p of pats) {
    const m = p.re.exec(text);
    if (!m) continue;
    const rest = matchText(text.slice(m[0].length).replace(/^ /, ""), pats);
    if (rest) return [{ key: p.key, en: p.en }, ...rest];
  }
  return null;
}

// ---- the places ready now: the released jurisdictions profiles, read as data (R11, R14) ----

/**
 * Joined as DEC-247 (3) joins them: commas, "and" before the last, no serial comma; "" when none is ready (R14).
 * @param {readonly string[]} names
 * @returns {string}
 */
export function joinPlaces(names) {
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/**
 * The places ready now, joined: the released (`test: false`) profiles' names in `dir`, read as data, never imported.
 * @param {URL} [dir]
 * @returns {string}
 */
export function placesReady(dir = new URL("jurisdictions/profiles/", ROOT)) {
  /** @type {string[]} */
  const names = [];
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".mjs")).sort()) {
    const src = readFileSync(new URL(f, dir), "utf8");
    const name = /^\s*name:\s*"((?:[^"\\]|\\.)*)"/m.exec(src), test = /^\s*test:\s*(true|false)\b/m.exec(src);
    if (!name || !test) throw new Error(`site build: ${f} has no top-level name or test`);
    if (test[1] === "false") names.push(String(JSON.parse(`"${name[1]}"`))); // a JSON string literal: always a string
  }
  return joinPlaces(names);
}

// ---- the transform ----

const KEEP = new Set(["class", "href", "viewBox", "aria-hidden", "aria-label", "aria-current", "data-tone"]);
const DROP_CLASS = new Set(["mk-data", "st"]);

/**
 * The site's pages and parts from the design at `commit`, with `places` as the places ready now.
 * @param {{ commit?: string, places?: string }} [options]
 * @returns {Generated}
 * @throws {Error & { code: string, unkeyed: string[] }} UNKEYED when the design draws a sentence no key in KEYS holds
 */
export function generate({ commit = SITE_COMMIT, places = placesReady() } = {}) {
  const pats = patterns();
  /* R14: with no place ready, the places step is the key that says so, never "Places ready now:" with nothing after it. */
  const NOPLACE = "screen.site.steps.name.noplace";
  /** @param {Match[] | null} m @returns {Match[] | null} */
  const keyed = (m) => (m && !places ? m.map((k) => (k.key === "screen.site.steps.name" ? { key: NOPLACE, en: norm(word(NOPLACE)) } : k)) : m);
  const tree = parse(designMain(commit));
  /** @type {string[]} */
  const unkeyed = [];
  /** @type {{ readonly [name: string]: string }} */
  const fills = { example: words("screen.site.uses.ask.example"), places: esc(places), address: "{{stewards}}" };

  /** @param {HtmlElement} el @param {{ readonly [name: string]: string }} [extra] @returns {string} */
  const attrsOf = (el, extra = {}) => {
    let s = "";
    const a = { ...el.attrs, ...extra };
    if (a.class !== undefined) a.class = classes({ attrs: a }).filter((c) => !DROP_CLASS.has(c) && !/^st-/.test(c)).join(" ");
    for (const [k, v] of Object.entries(a)) {
      if (!KEEP.has(k) || v === null) continue;
      if (k === "class" && !v) continue;
      s += k === "href" && v.startsWith("{{") ? v : ` ${k}="${k === "aria-label" ? sentence(v) : esc(v)}"`;
    }
    return s;
  };
  /** @param {string} text @returns {string} */
  const sentence = (text) => {
    const m = keyed(matchText(norm(text), pats));
    if (!m) { unkeyed.push(norm(text)); return ""; }
    return m.map((k) => words(k.key, fills)).join(" ");
  };
  /** @param {HtmlElement} el @returns {string} */
  const hrefOf = (el) => {
    const go = /dataset\.st='(\w)'/.exec(el.attrs.onclick || "");
    if (go) {
      const to = STATES[String(go[1])];
      if (!to) throw new Error(`site build: a link to a state with no page: ${go[1]}`);
      return to[1];
    }
    if (el.attrs["data-goto"] === "install") return "{{installer}}";
    throw new Error(`site build: a link with no place to go: ${norm(textOf(el))}`);
  };
  /* The design's emphasis kept over the same words: when the keys' English is the drawn text, each <b> of the drawing
     is drawn over the same span; otherwise a leading <b> stays bold while the English still begins with its words. */
  /** @type {{ readonly [name: string]: string }} */
  const RAW = { example: word("screen.site.uses.ask.example"), places };
  /** @param {HtmlNode[]} body @param {readonly Match[]} m @returns {string | null} */
  const emphasised = (body, m) => {
    if (!m.every((k) => namesOf(k.key).every((v) => v in RAW))) return null;
    if (!body.every((k) => typeof k === "string" || (k.tag === "b" && k.kids.every((x) => typeof x === "string")))) return null;
    const raw = m.map((k) => word(k.key, Object.fromEntries(namesOf(k.key).map(/** @returns {[string, string | undefined]} */ (v) => [v, RAW[v]])))).join(" ");
    const segs = body.map(/** @returns {[string, boolean]} */ (k) => [(typeof k === "string" ? k : textOf(k)).replace(/\s+/g, " "), typeof k !== "string"]);
    const joined = segs.map((x) => x[0]).join("");
    if (norm(joined) !== norm(raw)) return null;
    let pos = joined.trimStart().length - joined.length, out = "";
    for (const [t, b] of segs) {
      const piece = raw.slice(Math.max(pos, 0), Math.max(pos + t.length, 0));
      pos += t.length;
      out += b ? `<b>${esc(piece)}</b>` : esc(piece);
    }
    return out;
  };
  /** @param {HtmlNode[]} body @param {readonly Match[]} m @returns {string} */
  const leadBold = (body, m) => m.map((k, i) => {
    const w = words(k.key, fills), lead = body.find((x) => typeof x !== "string" || norm(x));
    if (i === 0 && lead && typeof lead !== "string" && lead.tag === "b") {
      const b = norm(textOf(lead));
      if (k.en.startsWith(b) && !/\u0001/.test(k.en.slice(0, b.length))) {
        const cut = esc(word(k.key, slotsOf(k.key)).slice(0, b.length)).length;
        return `<b>${w.slice(0, cut)}</b>${w.slice(cut)}`;
      }
    }
    return w;
  }).join(" ");
  /* An element whose whole text is keys' sentences is drawn as them: a leading <b> stays bold over the same words, and
     leading icons stay; otherwise its children are drawn one by one. */
  /** @param {HtmlNode} n @returns {string} */
  const draw = (n) => {
    if (typeof n === "string") { if (norm(n)) unkeyed.push(norm(n)); return n.trim() ? "" : n.replace(/\s+/g, " "); }
    if (n.repl !== undefined) return n.repl;
    const cl = classes(n);
    if (cl.includes("mk-mockctl")) return "";
    /** @type {{ [name: string]: string }} */
    const extra = {};
    if (n.tag === "a") extra.href = hrefOf(n);
    if (n.tag === "use") extra.href = `/app/assets/icons.svg${n.attrs.href}`;
    const open = `<${n.tag}${attrsOf(n, extra)}${VOID.has(n.tag) ? "/" : ""}>`;
    if (VOID.has(n.tag)) return open;
    const text = norm(textOf(n));
    /** @type {HtmlElement[]} */
    const icons = [];
    for (const k of n.kids) { if (typeof k !== "string" && !norm(textOf(k))) icons.push(k); else if (typeof k !== "string" || norm(k)) break; }
    const m = text && n.kids.some((k) => typeof k === "string" && norm(k)) ? keyed(matchText(text, pats)) : null;
    /** @type {string} */
    let inner;
    if (m) inner = icons.map(draw).join("") + (emphasised(n.kids.slice(icons.length), m) ?? leadBold(n.kids.slice(icons.length), m));
    else inner = n.kids.map(draw).join("");
    return open + inner + `</${n.tag}>`;
  };

  const states = Object.fromEntries(find(tree, (e) => classes(e).includes("st")).map(/** @returns {[string, HtmlElement]} */ (e) => {
    const st = classes(e).find((c) => /^st-/.test(c));
    if (st === undefined) throw new Error("site build: the design has a state with no st- class");
    return [st.slice(3), e];
  }));
  /** @param {string} s @returns {HtmlElement} */
  const stateOf = (s) => {
    const e = states[s];
    if (!e) throw new Error(`site build: the design has no state ${s}`);
    return e;
  };
  for (const s of Object.keys(STATES)) stateOf(s);
  const head = first(find(tree, (e) => classes(e).includes("mk-setuphead")), "setup head");

  /* R5: the featured case's section, drawn only while FEATURED_CASE is set. */
  const pub = find(stateOf("a"), (e) => e.attrs["data-goto"] === "published")[0];
  const featSec = first(find(stateOf("a"), (e) => e.tag === "section" && find(e, (x) => x === pub).length), "featured case's section");
  const featRow = first(find(featSec, (e) => classes(e).includes("cs-row")), "featured case's row");
  const featIcon = draw(first(featRow.kids.filter((k) => typeof k !== "string" && k.tag === "svg"), "featured case's icon"));
  featRow.repl = `<div class="cs-row">${featIcon}<span><b><a class="cs-ref" href="{{href}}">${words("screen.site.onecase.title")}</a></b>`
    + `<span class="meta">${words("screen.site.onecase.meta")}</span></span></div>`;
  const featured = draw(featSec);
  featSec.repl = "{{featured}}";

  /* R4: the listed groups' rows. */
  const sheet = first(find(stateOf("c"), (e) => classes(e).includes("cs-sheet")), "groups' sheet");
  const gRow = first(find(sheet, (e) => classes(e).includes("cs-row")), "group's row");
  const gIcon = draw(first(gRow.kids.filter((k) => typeof k !== "string" && k.tag === "svg"), "group's icon"));
  const groupRow = `<div class="cs-row">${gIcon}<span><b>{{name}}</b> · {{place}}<span class="meta"><span>{{focus}}</span> · {{cases}}</span></span>`
    + `<a class="cs-ref" href="{{href}}">${words("screen.site.groups.visit")}</a></div>`;
  sheet.repl = '<div class="cs-sheet">{{rows}}</div>';

  /* R7: "Create your group" opens INSTALLER_ADDRESS; until it is set, it is drawn with nowhere to go. */
  const headHtml = draw(head);
  /** @param {string} s @returns {string} */
  const title = (s) => (s === "a" ? words("screen.site.name") : `${sentence(norm(textOf(first(find(stateOf(s), (e) => e.attrs["aria-current"] === "page"), `current page of state ${s}`))))} · ${words("screen.site.name")}`);
  /** @param {string} t @param {string} body @returns {string} */
  const doc = (t, body) => `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">`
    + `<title>${t}</title><link rel="stylesheet" href="/app/assets/civicsmith.css"><link rel="stylesheet" href="/app/assets/shell.css"><link rel="icon" type="image/svg+xml" href="/favicon.svg"></head>`
    + `<body class="cs"><div class="cs-frame mk-plain" data-frame="setup"><main class="mk-plainmain">${headHtml}${body}</main></div></body></html>\n`;
  /** @type {{ [name: string]: string }} */
  const pages = {};
  for (const [s, [name]] of Object.entries(STATES)) pages[name] = doc(title(s), stateOf(s).kids.map(draw).join("").trim());

  /* R1: the 404 page in the same frame: the menu with no page marked, the sentence, and the way back. */
  const nav = first(find(stateOf("a"), (e) => e.tag === "nav"), "menu");
  for (const a of nav.kids) if (typeof a !== "string") delete a.attrs["aria-current"];
  pages.notFound = doc(words("screen.site.name"), `${draw(nav)}<div class="mk-h"><h1 class="t-title">${words("screen.site.notfound")}</h1></div>`
    + `<div class="mk-acts"><a href="/" class="cs-btn">${words("screen.site.back")}</a></div>`);

  if (unkeyed.length) {
    const e = new Error(`site build: the design draws sentences no key in KEYS holds (R12; a REPORT to BOB):\n  ${[...new Set(unkeyed)].join("\n  ")}`);
    throw Object.assign(e, { code: "UNKEYED", unkeyed: [...new Set(unkeyed)] });
  }
  /** @type {GeneratedParts} */
  const parts = {
    featured, groupRow,
    caseOne: words("screen.site.groups.case.one"), casesOne: words("screen.site.groups.cases.one"),
    caseMany: words("screen.site.groups.case.many"), casesMany: words("screen.site.groups.cases.many"),
    stewardsUnset: `<b>${words("screen.site.questions.unset")}</b>`, stewardsSet: '<a href="mailto:{{address}}">{{address}}</a>',
  };
  return { pages, parts };
}

/**
 * site/src/pages.mjs's text: `generate`'s pages and parts at `commit`, as frozen objects of JSON strings.
 * @param {Generated} generated
 * @param {string} [commit]
 * @returns {string}
 */
export function render({ pages, parts }, commit = SITE_COMMIT) {
  /** @param {{ readonly [name: string]: string }} x @returns {string} */
  const o = (x) => `Object.freeze({\n${Object.entries(x).map(([k, v]) => `  ${k}: ${JSON.stringify(v)},`).join("\n")}\n})`;
  return `/* GENERATED by site/build.mjs from the design's SCR.site at ${commit} and setup-words' words (R9, R12); never edit by hand.\n`
    + ` * Regenerate: node site/build.mjs (from the repository root); check: node site/build.mjs --check. */\n`
    + `export const SITE_COMMIT = ${JSON.stringify(commit)};\nexport const PAGES = ${o(pages)};\nexport const PARTS = ${o(parts)};\n`;
}

if (process.argv[1] && new URL(`file://${process.argv[1]}`).href === import.meta.url) {
  const text = render(generate());
  if (process.argv.includes("--check")) {
    const old = existsSync(OUT) ? readFileSync(OUT, "utf8") : "";
    if (old !== text) {
      const a = old.split("\n"), b = text.split("\n"), i = b.findIndex((l, j) => l !== a[j]);
      console.error(`site/src/pages.mjs is stale at line ${i + 1}`); process.exit(1);
    }
    console.log("site/src/pages.mjs is fresh");
  } else { writeFileSync(OUT, text); console.log(`wrote site/src/pages.mjs (${text.length} bytes)`); }
}
