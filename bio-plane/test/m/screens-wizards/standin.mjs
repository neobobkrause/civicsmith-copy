/* A stand-in for the shell's side of the guide's contract (J2, J3; K3143; interface-shell R31), so the guide is tested at
   its interface before the shell's half lands: one guide instance with its `view`, a kit `cs` that records every
   request, ring, fill, navigation and device note. Every op the guide calls is answered by the real store through the world's door
   as the member `as` (K5175; `world.mjs`); `faults` scripts only an answer the world cannot make (a failed read). `enter` plays the shell's route
   (a screen drawn, its reads settled, then `entered`); `cs.go` routes the same way. The guide's functions are called as
   the shell calls them: `start`, `entered`, `pressed`, `ring`, `control`, `render`, `marks`, and its acts' `send`/`done`. */
import { GUIDE, SCREENS } from "../../../src/screens-wizards/index.mjs";
import { wordsOf } from "../../../src/interface-shell/index.mjs";

/** @import { Json, Strings } from "./kit.mjs" */

/** @typedef {string | number | boolean | null | undefined} Plain a fill's value, written as text (null and undefined as nothing) */
/** @typedef {{[name: string]: Plain | {html: string}}} StandInFills a word's fills, by the `{name}` each fills: a value, or HTML put in as it is */
/**
 * A fault for an op: the answer `cs.call` hands back, or a function of the request's query and body that answers it.
 * @typedef {Json | ((query: Strings, body: Json | undefined) => Json)} StandInFault
 */
/** @typedef {{[op: string]: StandInFault}} StandInFaults */
/** @typedef {{query?: Strings, body?: Json}} CallArgs what an op is asked with: its query and, for a write, its body */
/**
 * A request the page makes, as the shell's `cs.call` hands it to `fetch`.
 * @typedef {Object} PageRequest
 * @property {string} url
 * @property {{method: string} | {method: string, headers: {"content-type": string}, body: string}} init a read's (GET), or a write's (POST, its body as JSON)
 */
/** @typedef {{op: string, query: Strings, body: Json | undefined}} Asked an op the guide asked, as the stand-in records it */
/** @typedef {CallArgs & {refuse?: string}} ActRequest what an act's `send` hands the shell (interface-shell R21): a refusal's key, or the request's parts */
/** @param {unknown} v what a `send` handed back @returns {ActRequest | null} it as a request; null where it handed back none */
const sentOf = (v) => {
  if (v === null || v === undefined) return null;
  if (typeof v !== "object") throw new TypeError("an act's send handed back neither a request nor null");
  /** @type {ActRequest} */
  const req = v;
  return req;
};

const WORDS = new Map(wordsOf([...SCREENS, GUIDE]));
const ESCAPED = new Map([["&", "&amp;"], ["<", "&lt;"], [">", "&gt;"], ["\"", "&quot;"], ["'", "&#39;"]]);
/** @param {Plain} s @returns {string} `s` as text written into HTML (null and undefined as nothing) */
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ESCAPED.get(c) ?? c);
/**
 * The shell's `w` (its R5): an unknown key is drawn as the key itself.
 * @param {string} key
 * @param {StandInFills} [fills]
 * @returns {string}
 */
export const w = (key, fills) => esc(WORDS.has(key) ? WORDS.get(key) : key).replace(/\{(\w+)\}/g, (/** @type {string} */ m, /** @type {string} */ n) => {
  if (!fills || !(n in fills)) return m;
  const v = fills[n];
  return v && typeof v === "object" && "html" in v ? v.html : esc(v);
});
const UNESCAPED = new Map([["amp", "&"], ["lt", "<"], ["gt", ">"], ["quot", '"'], ["#39", "'"]]);
/** @param {string} s @returns {string} the text a member reads in the HTML `s`: its tags as spaces, its five escapes read, its space squashed */
export const unhtml = (s) => String(s).replace(/<[^>]*>/g, " ").replace(/&(amp|lt|gt|quot|#39);/g, (/** @type {string} */ m, /** @type {string} */ e) => UNESCAPED.get(e) ?? m).replace(/\s+/g, " ").trim();
/**
 * A word's text as drawn, filled.
 * @param {string} key
 * @param {StandInFills} [fills]
 * @returns {string}
 */
export const said = (key, fills) => unhtml(w(key, fills));
/** @param {number} [n] how many turns of the event loop @returns {Promise<void>} once `n` turns have passed */
export const settle = async (n = 20) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };

/**
 * The page's request for `op`, as the shell's `cs.call` makes it.
 * @param {string} op
 * @param {CallArgs} [o]
 * @returns {PageRequest}
 */
const requestOf = (op, o = {}) => {
  /** @type {[string, string][]} `op` first, then the query's own (as `{op, ...query}` orders them) */
  const pairs = [["op", op], ...Object.entries(o.query || {})];
  return { url: `/api/?${new URLSearchParams(Object.fromEntries(pairs))}`,
    init: o.body === undefined ? { method: "GET" } : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(o.body) } };
};

/** @type {StandInFaults} */
const NO_FAULTS = {};
/** @type {{[screen: string]: string[]}} */
const NO_DRAWN = {};
/** @type {{[op: string]: string}} */
const NO_FIELDS = {};
/** @type {string | null} */
const NO_SCREEN = null;
/** @returns {{[id: string]: string}} a new, empty set of field values (the stand-in writes to it) */
const noValues = () => ({});

/**
 * `team`, `as`: the world (`world.mjs`) and the member whose door answers every op; `faults`: op → an answer (or `(query, body) => answer`)
 * for a read that failed, the one thing the world cannot be asked to make (`silent`, a refusal's shape).
 * `drawn`: screen → the ops whose controls that screen draws for this member (what `cs.ring` finds).
 * `fields`: op → the id of the field that act sends (what `cs.fieldOf` finds); `values`: field id → its text.
 */
export function standIn({ team = null, as = null, faults = NO_FAULTS, reachable = false, drawn = NO_DRAWN, fields = NO_FIELDS, values = noValues(), kit = {} } = {}) {
  /** @type {Asked[]} every op the guide asked, and each of its own acts' requests */
  const requests = [];
  /** @type {string[]} each op the guide rang */
  const rings = [];
  /** @type {{id: string, value: string, label: string | undefined}[]} each field the guide filled */
  const fills = [];
  /** @type {[string, string | null | undefined][]} each screen the guide opened, and its subject */
  const nav = [];
  /** @type {string[]} each part of the view the guide set */
  const sets = [];
  /** @type {Map<string, string>} what the guide kept */
  const store = new Map();
  /* the world answers after real work, which a count of ticks does not wait for: settling also waits while a call of the guide is out */
  let inflight = 0;
  /** @param {number} [n] */
  const quiet = async (n = 20) => { do { await settle(n); } while (inflight > 0); };
  const me = as ? { member: as.member, handle: as.handle } : { member: "mai", handle: "mai" };
  const view = { ui: {}, me, reachable, screen: NO_SCREEN, subject: NO_SCREEN, parts: GUIDE.parts };
  let routing = Promise.resolve();
  /** @param {string} op @param {CallArgs} [o] */
  const answer = async (op, o = {}) => {
    if (Object.hasOwn(faults, op)) { const f = faults[op]; return typeof f === "function" ? f(o.query || {}, o.body) : f; }
    if (!team || !as) throw new Error(`standIn: ${op} was asked with no world to answer it`);
    /* what the shell's `cs.call` hands back (interface-shell R21): the whole answer, or a refusal's own fields */
    const j = (await team.world.door(requestOf(op, o), as)).json;
    const value = j && typeof j === "object" && "result" in j ? j.result : j;
    return j && typeof j === "object" && j.ok === false ? j : value && typeof value === "object" && value.ok === false ? value : j;
  };
  const cs = {
    w, esc,
    /** @param {string} op @param {CallArgs} [o] */
    async call(op, o = {}) {
      requests.push({ op, query: o.query || {}, body: o.body });
      inflight++;
      try { return await answer(op, o); } finally { inflight--; }
    },
    set(name, v) { view.ui[name] = v; sets.push(name); },
    go(screen, subject) { nav.push([screen, subject]); routing = routing.then(() => enter(screen, subject)); },
    ring(op) { rings.push(op); return (drawn[String(view.screen)] || []).includes(op); },
    fieldOf(op) { return (drawn[String(view.screen)] || []).includes(op) && Object.hasOwn(fields, op) ? fields[op] : null; },
    fill(id, value, o) { fills.push({ id, value, label: o && o.label }); values[id] = value; },
    value(id) { return Object.hasOwn(values, id) ? values[id] : null; },
    kept(k) { return store.has(k) ? store.get(k) : null; },
    keep(k, v) { store.set(k, String(v)); },
    act(op, o = {}) { const a = GUIDE.acts.find((x) => x.op === op); return a ? `<button type="button" data-act="${op}">${w(o.label || "act." + op + ".label")}</button>` : ""; },
    field(id, labelKey) { return `<label for="${id}">${w(labelKey)}</label><input id="${id}">`; },
    choice(id, labelKey, options) { return `<label for="${id}">${w(labelKey)}</label><select id="${id}">${options.map((o) => `<option value="${esc(o.value)}">${esc(o.text)}</option>`).join("")}</select>`; },
    ...kit,
  };
  /** @param {string} screen @param {string | null} [subject] */
  async function enter(screen, subject = null) {
    view.screen = screen;
    view.subject = subject;
    await GUIDE.entered(cs, view, { screen, subject });
    await quiet();
  }
  const out = {
    view, cs, answered: null, requests, rings, fills, nav, sets, store, values,
    enter: async (/** @type {string} */ screen, /** @type {string | null | undefined} */ subject) => { await enter(screen, subject); await routing; await quiet(); },
    async start(o) { await GUIDE.start(cs, view, o); await quiet(); await routing; await quiet(); },
    async control(/** @type {string} */ what, d) { await GUIDE.control(cs, view, what, d); await quiet(); await routing; await quiet(); },
    /** @param {string} op @param {string} screen */
    async pressed(op, screen, extra = {}) { GUIDE.pressed(cs, view, { op, screen, ...extra }); await quiet(); },
    async ring() { GUIDE.ring(cs, view); await quiet(); },
    render: () => GUIDE.render(cs, view),
    text: () => unhtml(GUIDE.render(cs, view)),
    marks: () => GUIDE.marks(cs, view),
    /* the guide's own act, as the shell runs it (its R21: `send`, then `done` on success) */
    /** @param {string} op @returns {Promise<ActRequest | null>} what its `send` handed back */
    async act(op) {
      const a = GUIDE.acts.find((x) => x.op === op);
      if (a === undefined || a.send === undefined) throw new TypeError(`the guide has no act ${op} to send`);
      const req = sentOf(a.send(view, { dataset: {} }, cs, {}));
      if (!req || req.refuse) return req;
      requests.push({ op, query: req.query || {}, body: req.body });
      const made = team && as ? await answer(op, req) : { ok: true, result: { ok: true } };
      out.answered = made;
      if (a.done && made && made.ok !== false && !(made.result && made.result.ok === false)) a.done(view, made, cs);
      await quiet();
      return req;
    },
    progress: () => requests.filter((r) => r.op === "wizardprogress").map((r) => r.body),
  };
  return out;
}
