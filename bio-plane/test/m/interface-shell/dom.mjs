/* interface-shell's tests: a small document stand-in (draft-T46-interface §7 T2 (a): one shared stand-in, owned here and
   imported by the screen modules' tests; no new dependency). It parses the HTML the shell and the screens draw into a
   tree, answers the selectors they use (tags, `#id`, `.class`, `[attr]`, `[attr="v"]`, compounds, descendant and child
   combinators, comma lists), serializes `innerHTML` back, bubbles events, and reflects the form properties a page reads
   (`value`, `checked`, `files`, `hidden`). It runs no script and loads nothing. */

/** @typedef {(ev: Event) => unknown} Listener a handler added on a node or on the window, called with the event (`this`: the node it hears on) */
/**
 * @typedef {Object} View the window a document is drawn in (the harness's), as far as an event's bubbling reads it
 * @property {{ readonly [type: string]: readonly Listener[] | undefined }} listeners its handlers, by event type
 */
/**
 * @typedef {Object} FormProps what a page set on a form control, over its attributes
 * @property {string} [value] the value set, as text
 * @property {boolean} [checked] the box ticked or not
 * @property {readonly object[]} [files] the files a test chose on a file input, as it handed them
 */
/** @typedef {{ [property: string]: string }} Style an element's style properties set, by name (its one method, `setProperty(name, value)`, is not enumerable) */
/**
 * @typedef {Object} ClassList an element's classes, read from and written to its `class` attribute
 * @property {(c: string) => boolean} contains
 * @property {(c: string) => void} add
 * @property {(c: string) => void} remove
 * @property {(c: string, on?: boolean) => void} toggle `on` absent: the class flips
 */
/** @typedef {(el: Element) => boolean} Matcher whether an element matches a selector */

/** @type {Set<string>} */
const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
/** @type {Set<string>} */
const RAW = new Set(["script", "style", "textarea", "title"]);
/** @type {{ readonly [name: string]: string }} */
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
/**
 * Text with its character references read (`&amp;`, `&#38;`, `&#x26;`); a name it does not know stays as written.
 * @param {string} s
 * @returns {string}
 */
export const decode = (s) => String(s).replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (/** @type {string} */ m, /** @type {string} */ e) =>
  e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENT[e] ?? m);
/** @param {string} s @returns {string} */
const escText = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[/** @type {"&" | "<" | ">"} the pattern's own characters */ (c)]));
/** @param {string} s @returns {string} */
const escAttr = (s) => String(s).replace(/[&"<>]/g, (c) => ({ "&": "&amp;", '"': "&quot;", "<": "&lt;", ">": "&gt;" }[/** @type {"&" | '"' | "<" | ">"} the pattern's own characters */ (c)]));

/* a node of the stand-in document: what `Element`, `Text` and `Document` share (its `textContent` among it); exported so the
   members the tests of every screen module read on a node (`textNodes(root)[i].textContent`) are this module's stated interface */
export class Node {
  /** @param {Document | null} doc the document the node belongs to; null only from the document itself, which names itself at once */
  constructor(doc) {
    /* the document the node belongs to: its kind is left unstated, as a page writes `scrolledTo` on it, which it does not declare */
    this.ownerDocument = /** @type {Document} the document's own is set just after */ (doc);
    /** @type {Element | Document | null} */ this.parentNode = null;
    /** @type {Array<Element | Text>} */ this.childNodes = [];
    /** @type {{ [type: string]: Listener[] }} */ this.listeners = {};
  }
  get parentElement() { return this.parentNode && this.parentNode.nodeType === 1 ? this.parentNode : null; }
  /** @param {string} t @param {Listener} f @returns {void} */
  addEventListener(t, f) { (this.listeners[t] ||= []).push(f); }
  /** @param {string} t @param {Listener} f @returns {void} */
  removeEventListener(t, f) { this.listeners[t] = (this.listeners[t] || []).filter((x) => x !== f); }
  /** @param {Node | null} n @returns {boolean} */
  contains(n) { for (let /** @type {Node | null} */ x = n; x; x = x.parentNode) if (x === this) return true; return false; }
  /** @returns {string} */
  get textContent() { return this.childNodes.map((c) => c.textContent).join(""); }
  /** @param {unknown} v */
  set textContent(v) { this.childNodes.forEach((c) => (c.parentNode = null)); this.childNodes = []; if (v !== "") this.append(new Text(this.ownerDocument, String(v))); }
  /** @param {...(Element | Text)} ns @returns {void} */
  append(...ns) { for (const n of ns) { if (n.parentNode) n.parentNode.removeChild(n); n.parentNode = /** @type {Element | Document} only those are given children */ (/** @type {unknown} */ (this)); this.childNodes.push(n); } }
  /** @template {Element | Text} T @param {T} n @returns {T} */
  appendChild(n) { this.append(n); return n; }
  /** @template {Element | Text} T @param {T} n @param {Element | Text | null} [ref] @returns {T} */
  insertBefore(n, ref) {
    if (!ref) return this.appendChild(n);
    if (n.parentNode) n.parentNode.removeChild(n);
    n.parentNode = /** @type {Element | Document} only those are given children */ (/** @type {unknown} */ (this));
    this.childNodes.splice(this.childNodes.indexOf(ref), 0, n);
    return n;
  }
  /** @template {Element | Text} T @param {T} n @returns {T} */
  removeChild(n) { this.childNodes = this.childNodes.filter((c) => c !== n); n.parentNode = null; return n; }
  get children() { return this.childNodes.filter((c) => c.nodeType === 1); }
  get nextElementSibling() { const s = this.parentNode ? this.parentNode.children : []; return s[s.indexOf(this) + 1] || null; }
  get previousElementSibling() { const s = this.parentNode ? this.parentNode.children : []; return s[s.indexOf(this) - 1] || null; }
  /* Every element under the node, in document order (Generator<Element>), and so what the finders below answer
     (querySelectorAll: Element[]; querySelector, getElementById: Element | null). Its kind is left unstated: the tests,
     the harness's `root()` among them, read the finders' answers without a check, which a stated kind would refuse or
     list in every test (ARCH: a conversion leaves unstated what a provider cannot yet take). */
  *descendants() { for (const c of this.childNodes) { if (c.nodeType === 1) { yield c; yield* c.descendants(); } } }
  /** @param {string} sel */
  querySelectorAll(sel) { const m = compile(sel); return [...this.descendants()].filter((e) => m(e)); }
  /** @param {string} sel */
  querySelector(sel) { const m = compile(sel); for (const e of this.descendants()) if (m(e)) return e; return null; }
  /* `ev` is an Event; its kind is left unstated, as the members it was made with (`target`, `bubbles`) are copied onto it unnamed */
  /** @returns {boolean} whether no handler prevented the default */
  dispatchEvent(ev) {
    ev.target ||= this;
    /** @type {Array<Node | View>} */
    const path = [];
    for (let /** @type {Node | null} */ x = this; x; x = x.parentNode) path.push(x);
    if (this.ownerDocument && this.ownerDocument.defaultView && path[path.length - 1] === this.ownerDocument) path.push(this.ownerDocument.defaultView);
    const bubbles = ev.bubbles !== false;
    for (const x of bubbles ? path : [this]) {
      ev.currentTarget = x;
      for (const f of [...((x.listeners || {})[ev.type] || [])]) f.call(x, ev);
      if (ev._stop) break;
    }
    return !ev.defaultPrevented;
  }
}
export class Text extends Node {
  /** @param {Document} doc @param {string} data */
  constructor(doc, data) {
    super(doc);
    /** @type {3} */ this.nodeType = 3;
    /** @type {string} */ this.data = data;
  }
  /** @returns {string} */
  get textContent() { return this.data; }
  /** @param {unknown} v */
  set textContent(v) { this.data = String(v); }
  /** @returns {string} */
  get nodeValue() { return this.data; }
}

export class Element extends Node {
  /** @param {Document} doc @param {string} tag */
  constructor(doc, tag) {
    super(doc);
    /** @type {1} */ this.nodeType = 1;
    /** @type {string} */ this.localName = tag.toLowerCase();
    /** @type {Map<string, string>} */ this.attrs = new Map();
    /** @type {FormProps} */ this._props = {};
    /** @type {Style} */ this.style = makeStyle();
  }
  /** @returns {string} */
  get tagName() { return this.localName.toUpperCase(); }
  /** @param {string} n */
  getAttribute(n) { n = n.toLowerCase(); return this.attrs.has(n) ? /** @type {string} held, as `has` answered */ (this.attrs.get(n)) : null; }
  /** @param {string} n @param {unknown} v @returns {void} */
  setAttribute(n, v) { this.attrs.set(n.toLowerCase(), String(v)); }
  /** @param {string} n @returns {void} */
  removeAttribute(n) { this.attrs.delete(n.toLowerCase()); }
  /** @param {string} n @returns {boolean} */
  hasAttribute(n) { return this.attrs.has(n.toLowerCase()); }
  /** @returns {string} */
  get id() { return this.getAttribute("id") || ""; }
  /** @param {unknown} v */
  set id(v) { this.setAttribute("id", v); }
  /** @returns {string} */
  get className() { return this.getAttribute("class") || ""; }
  /** @param {unknown} v */
  set className(v) { this.setAttribute("class", v); }
  /** @returns {ClassList} */
  get classList() {
    const el = this;
    const list = () => el.className.split(/\s+/).filter(Boolean);
    return {
      contains: (c) => list().includes(c),
      add: (c) => { if (!list().includes(c)) el.className = [...list(), c].join(" "); },
      remove: (c) => { el.className = list().filter((x) => x !== c).join(" "); },
      toggle: (c, on) => { const has = list().includes(c); if (on ?? !has) { if (!has) el.className = [...list(), c].join(" "); } else el.className = list().filter((x) => x !== c).join(" "); },
    };
  }
  /** @returns {{ [name: string]: string }} each `data-` attribute, by its name in camel case */
  get dataset() {
    const el = this;
    return new Proxy({}, {
      get: (_, k) => el.getAttribute("data-" + String(k).replace(/[A-Z]/g, (c) => "-" + c.toLowerCase())) ?? undefined,
      set: (_, k, /** @type {unknown} */ v) => { el.setAttribute("data-" + String(k).replace(/[A-Z]/g, (c) => "-" + c.toLowerCase()), v); return true; },
      has: (_, k) => el.hasAttribute("data-" + String(k).replace(/[A-Z]/g, (c) => "-" + c.toLowerCase())),
      ownKeys: () => [...el.attrs.keys()].filter((a) => a.startsWith("data-")).map((a) => a.slice(5).replace(/-([a-z])/g, (_, /** @type {string} */ c) => c.toUpperCase())),
      getOwnPropertyDescriptor: (_, k) => ({ enumerable: true, configurable: true, value: el.getAttribute("data-" + String(k).replace(/[A-Z]/g, (c) => "-" + c.toLowerCase())) }),
    });
  }
  /** @returns {boolean} */
  get hidden() { return this.hasAttribute("hidden"); }
  /** @param {unknown} v */
  set hidden(v) { if (v) this.setAttribute("hidden", ""); else this.removeAttribute("hidden"); }
  /** @returns {string} */
  get type() { return (this.getAttribute("type") || (this.localName === "input" ? "text" : this.localName === "button" ? "submit" : "")).toLowerCase(); }
  /** @returns {string} */
  get value() {
    if ("value" in this._props) return /** @type {string} set, as `in` answered */ (this._props.value);
    if (this.localName === "textarea") return this.textContent;
    if (this.localName === "select") { const o = this.querySelector("option[selected]") || this.querySelector("option"); return o ? o.value : ""; }
    if (this.localName === "option") return this.getAttribute("value") ?? this.textContent;
    return this.getAttribute("value") ?? (this.type === "checkbox" || this.type === "radio" ? "on" : "");
  }
  /** @param {unknown} v */
  set value(v) { this._props.value = String(v); }
  /** @returns {boolean} */
  get checked() { return "checked" in this._props ? /** @type {boolean} set, as `in` answered */ (this._props.checked) : this.hasAttribute("checked"); }
  /** @param {unknown} v */
  set checked(v) { this._props.checked = !!v; }
  /** @returns {readonly object[]} */
  get files() { return this._props.files || []; }
  /** @param {readonly object[]} v */
  set files(v) { this._props.files = v; }
  /** @returns {boolean} */
  get disabled() { return this.hasAttribute("disabled"); }
  /** @returns {string} */
  get href() { return this.getAttribute("href") || ""; }
  /** @returns {string} */
  get innerHTML() { return this.childNodes.map(serialize).join(""); }
  /** @param {unknown} h */
  set innerHTML(h) { this.childNodes.forEach((c) => (c.parentNode = null)); this.childNodes = []; parseInto(this, String(h)); }
  /** @returns {string} */
  get outerHTML() { return serialize(this); }
  /** @param {string} sel @returns {boolean} */
  matches(sel) { return compile(sel)(this); }
  /** @param {string} sel */
  closest(sel) { const m = compile(sel); for (let /** @type {Element | Document | null} */ x = this; x && x.nodeType === 1; x = x.parentNode) if (m(x)) return x; return null; }
  /* a focus without `preventScroll` scrolls the element into view, as a browser's does (recorded as `scrolledTo`, like `scrollIntoView`) */
  /** @param {{ preventScroll?: boolean }} [o] @returns {void} */
  focus(o) { const d = this.ownerDocument; const was = d.activeElement; if (!(o && o.preventScroll)) d.scrolledTo = this; if (was === this) return; d.activeElement = this;
    if (was && was !== d.body) was.dispatchEvent(new Event("focusout", { relatedTarget: this })); this.dispatchEvent(new Event("focusin")); }
  /** @returns {void} */
  blur() { const d = this.ownerDocument; if (d.activeElement === this) { d.activeElement = d.body; this.dispatchEvent(new Event("focusout")); } }
  /** @returns {void} */
  click() { this.dispatchEvent(new Event("click")); }
  /* an element's box (the stand-in lays nothing out: every member 0); its kind is left unstated, as tests put their own box in its place */
  getBoundingClientRect() { return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }; }
  /** @returns {void} */
  scrollTo() {}
  /** @returns {void} */
  scrollIntoView() { this.ownerDocument.scrolledTo = this; }
}
/** @returns {Style} */
function makeStyle() {
  /** @type {Style} */
  const s = {};
  Object.defineProperty(s, "setProperty", { value: (/** @type {string} */ k, /** @type {string} */ v) => { s[k] = v; } }); return s;
}

export class Event {
  /**
   * @param {string} type
   * @param {object} [init] the members the event is made with (`bubbles`, `target`, `relatedTarget`, `key`, ...), each copied onto it as it is
   */
  constructor(type, init = {}) {
    Object.assign(this, init);
    /** @type {string} */ this.type = type;
    /** @type {boolean} */ this.defaultPrevented = false;
    /** @type {boolean} */ this._stop = false;
  }
  /** @returns {void} */
  preventDefault() { this.defaultPrevented = true; }
  /** @returns {void} */
  stopPropagation() { this._stop = true; }
}

/** @param {Element | Text} n @returns {string} */
function serialize(n) {
  if (n.nodeType === 3) return n.parentNode && RAW.has((/** @type {Element} a text sits in an element */ (n.parentNode)).localName) ? n.data : escText(n.data);
  const attrs = [...n.attrs].map(([k, v]) => (v === "" && /^(hidden|checked|selected|disabled|data-nav|multiple|required)$/.test(k) ? " " + k : ` ${k}="${escAttr(v)}"`)).join("");
  return `<${n.localName}${attrs}>` + (VOID.has(n.localName) ? "" : n.childNodes.map(serialize).join("") + `</${n.localName}>`);
}

/**
 * HTML as the shell writes it: well-formed tags, quoted or bare attributes, entities, void and raw-text elements.
 * @param {Element | Document} parent the node the parsed nodes are appended to
 * @param {string} html
 * @returns {void}
 */
export function parseInto(parent, html) {
  const doc = parent.ownerDocument;
  /** @type {Array<Element | Document>} the open elements, `parent` first */
  const stack = [parent];
  const top = () => /** @type {Element | Document} the stack is never emptied */ (stack[stack.length - 1]);
  let i = 0;
  while (i < html.length) {
    const lt = html.indexOf("<", i);
    if (lt < 0) { top().append(new Text(doc, decode(html.slice(i)))); break; }
    if (lt > i) top().append(new Text(doc, decode(html.slice(i, lt))));
    if (html.startsWith("<!--", lt)) { const e = html.indexOf("-->", lt); i = e < 0 ? html.length : e + 3; continue; }
    if (html.startsWith("<!", lt)) { i = html.indexOf(">", lt) + 1; continue; }
    if (html[lt + 1] === "/") {
      const gt = html.indexOf(">", lt);
      const tag = html.slice(lt + 2, gt).trim().toLowerCase();
      for (let k = stack.length - 1; k > 0; k--) if ((/** @type {Element} above `parent`, each an element */ (stack[k])).localName === tag) { stack.length = k; break; }
      i = gt + 1;
      continue;
    }
    const m = /^<([a-zA-Z][\w-]*)/.exec(html.slice(lt));
    if (!m) { top().append(new Text(doc, "<")); i = lt + 1; continue; }
    const el = new Element(doc, /** @type {string} the pattern's one group always matches */ (m[1]));
    let j = lt + m[0].length;
    for (;;) {
      const a = /^\s*([^\s=/>"']+)(?:\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+)))?/.exec(html.slice(j));
      if (!a || !a[1]) break;
      el.setAttribute(a[1], decode(a[3] ?? a[4] ?? a[5] ?? ""));
      j += a[0].length;
    }
    const gt = html.indexOf(">", j);
    const selfClose = html[gt - 1] === "/";
    i = gt + 1;
    top().append(el);
    if (RAW.has(el.localName)) {
      const end = html.toLowerCase().indexOf("</" + el.localName, i);
      const raw = html.slice(i, end < 0 ? html.length : end);
      if (raw) el.append(new Text(doc, el.localName === "textarea" || el.localName === "title" ? decode(raw) : raw));
      i = end < 0 ? html.length : html.indexOf(">", end) + 1;
      continue;
    }
    if (!VOID.has(el.localName) && !selfClose) stack.push(el);
  }
}

/* selectors: a comma list of compounds joined by descendant (" ") or child (">") combinators */
/** @type {Map<string, Matcher>} */
const cache = new Map();
/** @param {string} sel @returns {Matcher} */
function compile(sel) {
  if (cache.has(sel)) return cache.get(sel);
  const alts = splitTop(sel, ",").map((s) => s.trim()).filter(Boolean).map(chain);
  /** @type {Matcher} */
  const f = (el) => alts.some((m) => m(el));
  cache.set(sel, f);
  return f;
}
/** @param {string} s @param {string} ch @returns {string[]} */
function splitTop(s, ch) {
  /** @type {string[]} */
  const out = []; let depth = 0, /** @type {string | null} */ q = null, cur = "";
  for (const c of s) {
    if (q) { if (c === q) q = null; cur += c; continue; }
    if (c === '"' || c === "'") { q = c; cur += c; continue; }
    if (c === "[") depth++; else if (c === "]") depth--;
    if (c === ch && depth === 0) { out.push(cur); cur = ""; } else cur += c;
  }
  out.push(cur);
  return out;
}
/** @param {string} sel @returns {Matcher} */
function chain(sel) {
  /** @type {string[]} */
  const parts = [];
  let cur = "", depth = 0, /** @type {string | null} */ q = null;
  for (const c of sel.replace(/\s*>\s*/g, " > ")) {
    if (q) { if (c === q) q = null; cur += c; continue; }
    if (c === '"' || c === "'") { q = c; cur += c; continue; }
    if (c === "[") depth++; else if (c === "]") depth--;
    if (/\s/.test(c) && depth === 0) { if (cur) parts.push(cur); cur = ""; } else cur += c;
  }
  if (cur) parts.push(cur);
  /** @type {Array<{ comb: string, m: Matcher }>} */
  const steps = [];
  let comb = " ";
  for (const p of parts) { if (p === ">") { comb = ">"; continue; } steps.push({ comb, m: compound(p) }); comb = " "; }
  return (el) => {
    /** @param {Element} e @param {number} k @returns {boolean} */
    const match = (e, k) => {
      if (!steps[k].m(e)) return false;
      if (k === 0) return true;
      if (steps[k].comb === ">") return !!e.parentElement && match(e.parentElement, k - 1);
      for (let p = e.parentElement; p; p = p.parentElement) if (match(p, k - 1)) return true;
      return false;
    };
    return match(el, steps.length - 1);
  };
}
/** @param {string} s @returns {Matcher} */
function compound(s) {
  /** @type {Matcher[]} */
  const tests = [];
  const re = /([a-zA-Z][\w-]*|\*)|#([\w-]+)|\.([\w-]+)|\[\s*([\w-]+)\s*(?:([~^$*|]?=)\s*(?:"([^"]*)"|'([^']*)'|([^\]\s]+)))?\s*\]|:not\(([^)]*)\)|:(checked|disabled)/g;
  /** @type {RegExpExecArray | null} */
  let m;
  while ((m = re.exec(s))) {
    if (m[1]) { const t = m[1].toLowerCase(); if (t !== "*") tests.push((e) => e.localName === t); }
    else if (m[2]) { const id = m[2]; tests.push((e) => e.getAttribute("id") === id); }
    else if (m[3]) { const c = m[3]; tests.push((e) => e.classList.contains(c)); }
    else if (m[4]) {
      const a = m[4], op = m[5], v = /** @type {string} read only with `op`, which the pattern never gives without a value */ (m[6] ?? m[7] ?? m[8]);
      tests.push((e) => { const x = e.getAttribute(a); if (x === null) return false; if (!op) return true;
        return op === "=" ? x === v : op === "^=" ? x.startsWith(v) : op === "$=" ? x.endsWith(v) : op === "*=" ? x.includes(v) : op === "~=" ? x.split(/\s+/).includes(v) : x === v || x.startsWith(v + "-"); });
    } else if (m[9]) { const inner = compile(m[9]); tests.push((e) => !inner(e)); }
    else if (m[10] === "checked") tests.push((e) => e.checked);
    else if (m[10] === "disabled") tests.push((e) => e.disabled);
  }
  return (e) => tests.every((t) => t(e));
}

export class Document extends Node {
  constructor() {
    super(null);
    this.ownerDocument = this;
    /** @type {9} */ this.nodeType = 9;
    /** @type {Element} */ this.documentElement = new Element(this, "html");
    this.append(this.documentElement);
    /** @type {Element} */ this.head = new Element(this, "head");
    /** @type {Element} */ this.body = new Element(this, "body");
    this.documentElement.append(this.head, this.body);
    /** @type {Element} */ this.activeElement = this.body;
    /** @type {string} */ this.title = "";
    /* the window the document is drawn in (a View), none until the harness gives it one: its kind is left unstated, as the harness's window states no kind of its handlers */
    this.defaultView = null;
  }
  /** @param {unknown} id */
  getElementById(id) { for (const e of this.descendants()) if (e.getAttribute("id") === String(id)) return e; return null; }
  /** @param {string} t @returns {Element} */
  createElement(t) { return new Element(this, t); }
  /** @param {string} t @returns {Text} */
  createTextNode(t) { return new Text(this, t); }
}

/**
 * A document holding `html`'s body (the served page), with its scripts kept as text.
 * @param {string} html
 * @returns {Document}
 */
export function documentOf(html) {
  const d = new Document();
  const body = /<body[^>]*>([\s\S]*)<\/body>/i.exec(html);
  const lang = /<html[^>]*\blang="([^"]*)"/i.exec(html);
  if (lang) d.documentElement.setAttribute("lang", lang[1]);
  /* the page's version, named in its head (R5, fix round 3) */
  const meta = /<meta\s+name="cs-version"\s+content="([^"]*)"/i.exec(html);
  if (meta) { const m = d.createElement("meta"); m.setAttribute("name", "cs-version"); m.setAttribute("content", meta[1]); d.head.append(m); }
  d.body.innerHTML = body ? body[1] : html;
  return d;
}

/**
 * Every text node under `root`, with the element it sits in.
 * @param {Element | Document} root
 * @returns {Text[]}
 */
export function textNodes(root) {
  /** @type {Text[]} */
  const out = [];
  /** @param {Element | Document} n */
  const walk = (n) => { for (const c of n.childNodes) { if (c.nodeType === 3) out.push(c); else if (c.nodeType === 1 && !["script", "style"].includes(c.localName)) walk(c); } };
  walk(root);
  return out;
}
