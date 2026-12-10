/* screens-wizards' tests over the real served page (as screens-settings' kit, B6, K3007): `interface-shell`'s
   `interfacePage(SCREENS)` booted by its harness (`test/m/interface-shell/harness.mjs`) over its document stand-in
   (`dom.mjs`), with a fake plane answering each op in its owner's shape. `open` boots the page at a screen and answers
   what the main area drew; `press` fills the fields, clicks the act's button as a member would, answers the shell's
   friction (a reason asked), and settles.

   `html(s)` reads an HTML string into a small tree, so the tests can find what a screen drew. `w`/`said` give a word's
   expected text. */
import { wordsOf, SHELL_OPS } from "../../../src/interface-shell/index.mjs";
import { boot, pending, silent } from "../interface-shell/harness.mjs";
import { decode } from "../interface-shell/dom.mjs";
import { SCREENS, GUIDE } from "../../../src/screens-wizards/index.mjs";
export { SCREENS, GUIDE };

// ---- the kit's own kinds ----

/**
 * A value as JSON carries it: what a request's body holds, and what a fault scripts.
 * @typedef {string | number | boolean | null | JsonList | JsonObject} Json
 */
/** @typedef {Json[]} JsonList */
/** @typedef {{[name: string]: Json}} JsonObject */
/** @typedef {{[name: string]: string}} Strings names to texts: an element's attributes, a request's query or headers */
/**
 * The top of a tree `html` reads (its `tag` is "#root"), or the empty row `panelOf` answers when it finds none: it is in no element.
 * @typedef {Object} HtmlRoot
 * @property {string} tag
 * @property {Strings} attrs
 * @property {HtmlNode[]} children
 * @property {undefined} [parent] none: it is in no element
 * @property {undefined} [text] none: a text is an `HtmlText`
 */
/**
 * An element `html` read: its tag and its attributes' names in lower case, the attributes' values unescaped, its children in
 * order, and the element (or the root) it is in.
 * @typedef {Object} HtmlEl
 * @property {string} tag
 * @property {Strings} attrs
 * @property {HtmlNode[]} children
 * @property {HtmlEl | HtmlRoot} parent
 * @property {undefined} [text] none: a text is an `HtmlText`
 */
/**
 * A run of text `html` read, unescaped, and the element (or the root) it is in.
 * @typedef {Object} HtmlText
 * @property {string} text
 * @property {HtmlEl | HtmlRoot} parent
 * @property {undefined} [tag] none: it is no element
 * @property {undefined} [children] none
 */
/** @typedef {HtmlEl | HtmlText} HtmlNode what an element holds */
/** @typedef {(e: HtmlEl) => boolean | string | undefined} ElPick whether an element is one sought (a text but "" is yes) */
/** @typedef {(e: HtmlEl | HtmlRoot) => boolean | string | undefined} UpPick whether an element, or the root, is the one sought */
/** @typedef {{[name: string]: string | number}} Fills a word's fills, by the `{name}` each fills */

// ---- reading HTML ----

const VOID = new Set(["area", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
const ENT = new Map([["amp", "&"], ["lt", "<"], ["gt", ">"], ["quot", '"'], ["apos", "'"], ["#39", "'"], ["nbsp", " "]]);
/** @param {string} s @returns {string} `s` with its character references read: the named ones the shell writes, and every numbered one */
export const unescape = (s) => String(s).replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (/** @type {string} */ m, /** @type {string} */ e) => {
  const named = ENT.get(e);
  if (named !== undefined) return named;
  if (e[0] === "#") return String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : Number(e.slice(1)));
  return m;
});

/**
 * What a closing `</tag>` leaves open: the element (or the root) that the nearest open `tag` from `cur` up is in, or undefined
 * where none is open. Only the root is in no element: `parent` is there for each element, and for nothing else.
 * @param {HtmlEl | HtmlRoot} cur
 * @param {string} tag
 * @returns {HtmlEl | HtmlRoot | undefined}
 */
function closed(cur, tag) {
  let c = cur;
  while (c.parent && c.tag !== tag) c = c.parent;
  return c.parent;
}

/**
 * An HTML string as `{tag: "#root", attrs, children}`; each element `{tag, attrs, children, parent}`, each text `{text, parent}`.
 * @param {string} s
 * @returns {HtmlRoot}
 */
export function html(s) {
  /** @type {HtmlRoot} */
  const root = { tag: "#root", attrs: {}, children: [] };
  /** @type {HtmlEl | HtmlRoot} */
  let cur = root;
  const re = /<!--[\s\S]*?-->|<\/([a-zA-Z][\w-]*)\s*>|<([a-zA-Z][\w-]*)((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>|([^<]+)|(<)/g;
  let m;
  while ((m = re.exec(s))) {
    if (m[1]) {
      const tag = m[1].toLowerCase();
      const up = closed(cur, tag);
      if (!up) throw new Error(`a closing </${tag}> with no element open`);
      cur = up;
    } else if (m[2]) {
      const tag = m[2].toLowerCase();
      /** @type {Strings} */
      const attrs = {};
      /* an opening tag's attributes group always takes part in its match ("" at least), and each attribute's name in the attribute's */
      for (const a of (m[3] ?? "").matchAll(/([^\s=>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g))
        attrs[(a[1] ?? "").toLowerCase()] = unescape(a[2] ?? a[3] ?? a[4] ?? "");
      /** @type {HtmlEl} */
      const el = { tag, attrs, children: [], parent: cur };
      cur.children.push(el);
      if (!VOID.has(tag) && !m[4]) cur = el;
    } else if (m[5] !== undefined) cur.children.push({ text: unescape(m[5]), parent: cur });
    else if (m[6]) throw new Error("a bare '<' in the drawn HTML");
  }
  if (cur !== root) throw new Error(`<${cur.tag}> left open`);
  return root;
}

/**
 * Every element and text under `n`, in document order.
 * @param {HtmlEl | HtmlRoot} n
 * @returns {Generator<HtmlNode, void, undefined>}
 */
export function* walk(n) { for (const c of n.children || []) { yield c; if (c.tag) yield* walk(c); } }
/**
 * The elements under `n` that `pred` picks, in document order.
 * @param {HtmlEl | HtmlRoot} n
 * @param {ElPick} pred
 * @returns {HtmlEl[]}
 */
export const all = (n, pred) => [...walk(n)].flatMap((c) => (c.tag && pred(c) ? [c] : []));
/**
 * The text under `n`, joined (as it stands in the tree).
 * @param {HtmlText | {children: HtmlNode[], text?: undefined}} n
 * @returns {string}
 */
export const textOf = (n) => (n.text !== undefined ? n.text : (n.children || []).map(textOf).join(""));
/** @param {string} s @returns {string} `s` with each run of space one space, trimmed */
export const squash = (s) => s.replace(/\s+/g, " ").trim();
/**
 * Every non-blank text node, trimmed.
 * @param {HtmlEl | HtmlRoot} n
 * @returns {string[]}
 */
export const texts = (n) => [...walk(n)].flatMap((c) => (c.text !== undefined && c.text.trim() ? [squash(c.text)] : []));
/** @param {HtmlEl | HtmlRoot} n @returns {HtmlEl[]} the act buttons under `n` (those with a `data-act`) */
export const acts = (n) => all(n, (e) => e.tag === "button" && e.attrs["data-act"]);
/** @param {HtmlEl | HtmlRoot} n @returns {(string | undefined)[]} the acts' ops under `n`, each once, sorted */
export const actOps = (n) => [...new Set(acts(n).map((e) => e.attrs["data-act"]))].sort();
/** @param {HtmlEl | HtmlRoot} n @returns {HtmlEl[]} the form fields under `n` */
export const fields = (n) => all(n, (e) => ["input", "textarea", "select"].includes(e.tag));
/**
 * The nearest element (or the root) `e` is in that `pred` picks, else null.
 * @param {HtmlEl} e
 * @param {UpPick} pred
 * @returns {HtmlEl | HtmlRoot | null}
 */
export const ancestor = (e, pred) => {
  /** @type {HtmlEl | HtmlRoot | undefined} */
  let p = e.parent;
  for (; p; p = p.parent) if (p.tag && pred(p)) return p;
  return null;
};

// ---- the words ----

/* The words the served page carries (interface-shell R5): `WORD_ROWS`, the shell's own and each screen's own rows. */
const ROWS = new Map(wordsOf([...SCREENS, GUIDE]));
export const WORDS = ROWS;
/**
 * The shell's `w(key, fills)` (its R5): the screen's own row first, else `WORD_ROWS`; each `{name}` filled, escaped.
 * @param {string} key
 * @param {Fills} [fills]
 * @returns {string}
 */
export function w(key, fills = {}) {
  const row = ROWS.get(key);
  if (row === undefined) throw new Error(`no word ${key}`);
  used.add(key);
  return esc(row.replace(/\{(\w+)\}/g, (/** @type {string} */ m, /** @type {string} */ n) => (n in fills ? String(fills[n]) : m)));
}
/** @type {Set<string>} */
const used = new Set();
/** @returns {Set<string>} the keys `w` was asked for since the last `resetUsed` */
export const usedKeys = () => new Set(used);
/** @returns {void} */
export const resetUsed = () => used.clear();
const ESCAPED = new Map([["&", "&amp;"], ["<", "&lt;"], [">", "&gt;"], ['"', "&quot;"], ["'", "&#39;"]]);
/** @param {string | number} s @returns {string} `s` as the shell writes it into HTML */
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ESCAPED.get(c) ?? c);
/**
 * A word's text with its fills, as a drawn text node reads it (unescaped), for comparison.
 * @param {string} key
 * @param {Fills} [fills]
 * @returns {string}
 */
export const said = (key, fills = {}) => squash(unescape(w(key, fills)));
/**
 * A word's text, unescaped, for a fill (the kit's `t`).
 * @param {string} key
 * @param {Fills} [fills]
 * @returns {string}
 */
export const t = (key, fills = {}) => unescape(w(key, fills));
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
/**
 * A date as the shell draws it (its R6): `date.daymonthyear` with `date.month.*`.
 * @param {string} iso a day (`YYYY-MM-DD`) or a time that starts with one
 * @returns {string}
 */
export const day = (iso) => { const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number); return said("date.daymonthyear", { day: String(d), month: t("date.month." + MONTHS[Number(m) - 1]), year: String(y) }); };

// ---- the served page, over the shell's harness ----

/**
 * What a fault scripts for an op: `"pending"` (a read that never answers), `"none"` or null (a failed one), or the answer's own body
 * (a refusal's shape, `ok: false` with no `result`, is sent with its `status`, else 409).
 * @typedef {"pending" | "none" | null | JsonObject} FaultAnswer
 */
/**
 * A fault for an op: its answer, or a function of the request's query (`op` left out) and body that answers it.
 * @typedef {FaultAnswer | ((query: Strings, body: Json | undefined) => FaultAnswer)} Fault
 */
/** @typedef {{[op: string]: Fault}} Faults */
/**
 * A request the page made, as the kit hands it to a test: its op, its query without `op`, its body, headers and method.
 * @typedef {Object} Sent
 * @property {string | null} op
 * @property {Strings} query
 * @property {Json | undefined} body
 * @property {Strings} headers
 * @property {string} method
 */
/**
 * What `press` fills, which button it clicks and the reason it gives when the shell asks one.
 * @typedef {Object} PressOptions
 * @property {{[name: string]: string | number}} [data] the button's `data-*` (by their names in camel case) and the values they must hold
 * @property {{[id: string]: string | boolean}} [values] a field's id and its text, or for a box whether it is ticked
 * @property {string} [reason] the reason given when the shell asks one
 */
/**
 * What `press` answers: the requests the act made, whether the shell drew a refusal beside it, and whether it asked a reason.
 * @typedef {Object} Pressed
 * @property {Sent[]} sent
 * @property {boolean} refused
 * @property {boolean} asked
 */
/**
 * The kit's own part of what `open` answers (beside the harness's page `b` and the screen `s`, as they come).
 * @typedef {Object} Opened
 * @property {null | {text: string, key: string | null}} refused what the shell drew beside the act last pressed, and its word's key
 * @property {{w: (key: string, fills?: Fills) => string}} cs the kit's `w`
 * @property {{readonly requests: Sent[], readonly all: Sent[]}} p the page's requests: the screens' own ops, and all of them
 * @property {() => Opened} redraw reads the main area again into `html`, `tree` and `text`
 * @property {string} html the main area's HTML
 * @property {HtmlRoot} tree `html` read
 * @property {string} text the main area's text, as a member reads it
 * @property {(op: string, o?: PressOptions) => Promise<Pressed>} press
 */

/** @type {Faults} */
const NO_FAULTS = {};
/** @type {string | null} */
const NO_SUBJECT = null;

/**
 * A fault the world cannot be asked to make (`"pending"`, `"none"`: a read that never answers, a failed one), as the harness answers it.
 * @param {FaultAnswer} a
 */
function toResponse(a) {
  if (a === "pending") return pending;
  if (a === "none" || a === null) return silent;
  if (a && a.ok === false && a.result === undefined) return { status: a.status || 409, json: a };
  return { status: 200, json: a };
}

/** @param {string} id */
export const screen = (id) => SCREENS.find((s) => s.id === id);

/** Boots the page at `/app/<id>[/<subject>]` as `as`, a member of `team` (`world.mjs`), over the world's door and the session its
 *  sign-in made: every op is answered by the real store. `faults` (op → answer or `(query, body) => answer`) is the one thing it cannot
 *  make: a read that stays pending, fails or is refused in a shape the real code does not give.
 *  @param {string} id */
export async function open(id, { team, as, faults = NO_FAULTS, subject = NO_SUBJECT, screens = SCREENS }) {
  const plane = Object.fromEntries(Object.entries(faults).map(([op, a]) => [op, (req) => { const q = { ...req.query }; delete q.op; return toResponse(typeof a === "function" ? a(q, req.body) : a); }]));
  const b = await boot({ screens, plane, ...team.world.boot(as), path: "/app/" + id + (subject !== null ? "/" + encodeURIComponent(subject) : "") });
  await b.settle(80);
  const main = () => b.doc.getElementById("cs-main");
  /** @type {Set<string | null>} */
  const SHELL = new Set(SHELL_OPS);
  /** @returns {Sent[]} */
  const reqs = () => b.requests.map((r) => { const q = { ...r.query }; delete q.op; return { op: r.op, query: q, body: r.body, headers: r.headers, method: r.method }; });
  const s = screen(id) || screens.find((x) => x.id === id);
  /** @type {Opened & {b: typeof b, s: typeof s}} */
  const out = { b, s, refused: null, cs: { w },
    p: { get requests() { return reqs().filter((r) => !SHELL.has(r.op)); }, get all() { return reqs(); } },
    redraw, html: "", tree: { tag: "#root", attrs: {}, children: [] }, text: "", press };
  /** @returns {Opened & {b: typeof b, s: typeof s}} */
  function redraw() { const m = main(); out.html = m ? m.innerHTML : ""; out.tree = html(out.html); out.text = squash(decode(textOf(out.tree))); return out; }
  out.redraw();
  /** Fills the fields (`values`: id → text, or true/false for a box), clicks the act's button whose `data-*` match
   *  `data`, answers the shell's reason when it asks one (`reason`), and settles. Answers the requests the act made and
   *  what the shell drew beside the act.
   *  @param {string} op
   *  @param {PressOptions} [o]
   *  @returns {Promise<Pressed>} */
  async function press(op, { data = {}, values = {}, reason } = {}) {
    const doc = b.doc;
    for (const [fid, v] of Object.entries(values)) {
      const el = doc.getElementById(fid);
      if (!el) continue;
      if (typeof v === "boolean") {
        if (el.type === "radio" && v) for (const r of doc.querySelectorAll('input[type="radio"]')) if (r.getAttribute("name") === el.getAttribute("name")) r.checked = false;
        el.checked = v;
      } else el.value = v;
    }
    const want = Object.entries(data).map(([k, v]) => ["data-" + k.replace(/[A-Z]/g, (/** @type {string} */ c) => "-" + c.toLowerCase()), String(v)]);
    const btn = main().querySelectorAll(`button[data-act="${op}"]`).find((e) => want.every(([a, v]) => e.getAttribute(a) === v));
    if (!btn) throw new Error(`${id}: no ${op} button drawn for ${JSON.stringify(data)}`);
    const ai = btn.getAttribute("data-ai");
    const before = b.requests.length;
    b.fire(btn, "click");
    await b.settle(80);
    const ta = doc.getElementById("cs-reason-" + String(ai).replace(":", "-"));
    if (ta && reason !== undefined) { ta.value = reason; b.fire(doc.querySelector(`[data-shell="reason-send"][data-for="${ai}"]`), "click"); await b.settle(80); }
    /** @type {Sent[]} */
    const sent = b.requests.slice(before).map((r) => { const q = { ...r.query }; delete q.op; return { op: r.op, query: q, body: r.body, headers: r.headers, method: r.method }; });
    const slot = main().querySelector(`[data-slot="${ai}"]`);
    const said2 = slot ? squash(decode(slot.textContent)) : "";
    out.refused = said2 ? { text: said2, key: keyOf(said2) } : null;
    out.redraw();
    return { sent, refused: !!said2 && !ta, asked: !!ta };
  }
  return out;
}

/** @type {Map<string, string>} */
const TEXT_KEY = new Map();
/** @param {string} text @returns {string | null} the key of the word, with no fills, whose text is `text` */
function keyOf(text) {
  if (!TEXT_KEY.size) for (const [k, en] of WORDS) if (!/\{\w+\}/.test(en) && !TEXT_KEY.has(en)) TEXT_KEY.set(en, k);
  return TEXT_KEY.get(text) || null;
}

// ---- what the page drew ----

/** @type {HtmlRoot} an empty cell: the text of a row with no cell is "" */
const NO_CELL = { tag: "td", attrs: {}, children: [] };

/**
 * A row the shell's `cs.rows` drew (its R19), by its key: the row, and its panel (the next row, `cs-panel`).
 * @param {HtmlEl | HtmlRoot} tree
 * @param {string} key the row's key (its buttons' `data-id`)
 * @param {string} [name] the row's name, its first cell's text: how a row with no acts is found
 * @param {string | null} [table] the table's name (`data-table`), or null for any
 * @returns {HtmlEl | HtmlRoot | null}
 */
export function rowOf(tree, key, name = key, table = null) {
  const b = all(tree, (e) => e.attrs["data-shell"] === "row" && e.attrs["data-id"] === String(key) && (table === null || e.attrs["data-table"] === table))[0];
  if (b) return ancestor(b, (e) => e.tag === "tr");
  // a row with no acts has no button: found by its first cell, its name
  return all(tree, (e) => e.tag === "tr" && /cs-r\b/.test(e.attrs.class || "") && squash(decode(textOf(e.children.filter((c) => c.tag)[0] || NO_CELL))) === String(name))[0] || null;
}
/**
 * `table` names the table: "library" (the wizards in use) or "own" (the fold's authoring table, R16).
 * @param {HtmlEl | HtmlRoot} tree
 * @param {string} key
 * @param {string | null} [table]
 * @returns {HtmlEl | HtmlRoot}
 */
export function panelOf(tree, key, table = null) {
  /** @type {HtmlRoot} an empty row: what is answered where no row, or no panel, is drawn */
  const none = { tag: "tr", attrs: {}, children: [] };
  const r = rowOf(tree, key, key, table);
  if (!r) return none;
  /* a row is an element: only the root, which no row is, is in no element */
  if (!r.parent) throw new TypeError("panelOf: the row found is the tree's root");
  const sib = r.parent.children.flatMap((c) => (c.tag ? [c] : []));
  const next = sib[sib.indexOf(r) + 1];
  return next && /cs-panel/.test(next.attrs.class || "") ? next : none;
}
/**
 * Whether the main area says a word, filled (its text, as the member reads it).
 * @param {{text: string}} o what `open` answered
 * @param {string} key
 * @param {Fills} [fills]
 * @returns {void}
 */
export const has = (o, key, fills) => { if (!o.text.includes(said(key, fills))) throw new Error(`not drawn: ${key} "${said(key, fills)}"`); };
/**
 * Whether the main area does not say a word, filled.
 * @param {{text: string}} o what `open` answered
 * @param {string} key
 * @param {Fills} [fills]
 * @returns {void}
 */
export const lacks = (o, key, fills) => { if (o.text.includes(said(key, fills))) throw new Error(`drawn: ${key}`); };
