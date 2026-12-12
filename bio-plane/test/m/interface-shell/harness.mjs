/* interface-shell's tests' harness, imported by the screen modules' tests too (draft-T46-interface §4 (1), (2)): the page
   `interfacePage(screens)` serves, run over the document stand-in (`dom.mjs`) with a scripted plane. Every request the
   page makes is recorded with its address, op, query, headers and body; the plane answers each op from a table (a value,
   a refusal, no answer, or never), with the frame's own reads answered by default. Timers are a fake clock, so the
   explanations' timings (R14) are read exactly. */
import { interfacePage, interfaceScript, NONCE_SLOT } from "../../../src/interface-shell/index.mjs";
import { webcrypto } from "node:crypto";
import { fileURLToPath } from "node:url";
import { declaredOpsOf } from "../../declared-ops.mjs";
import { documentOf, Event, textNodes } from "./dom.mjs";
/** @import { Screen, ScreenFn, Guide, PageOptions } from "../../../src/interface-shell/index.mjs" */
/** @import { Element, Document } from "./dom.mjs" */
/** @import { DeclaredOps, OpDeclaration } from "../../declared-ops.mjs" */

export { textNodes, Event };

/**
 * A member's session as the plane's `whoami` answers it (control-plane R18).
 * @typedef {{readonly tokenClass: string, readonly session: boolean, readonly member: string, readonly handle: string,
 *   readonly administer: boolean, readonly rootOfTrust: boolean, readonly capabilities: readonly string[],
 *   readonly vocabulary: readonly string[], readonly confinedTo: string | null}} WhoAmI
 */
/* A member's session as whoami answers it (control-plane R18). */
/** @type {WhoAmI} */
export const MEMBER = Object.freeze({ tokenClass: "member", session: true, member: "mai", handle: "mai", administer: false,
  rootOfTrust: false, capabilities: ["contribute"], vocabulary: ["contribute", "create_projects", "publish"], confinedTo: null });
/** @type {WhoAmI} */
export const ADMIN = Object.freeze({ ...MEMBER, member: "rosa", handle: "rosa", administer: true });

/**
 * One answer of the scripted plane (`boot({plane})`): an HTTP `status` with a JSON value (`json`), plain text (`text`),
 * NDJSON events (`ndjson`) or bytes of a content type (`bytes`, `type`); or no answer (`silent`: the fetch throws) or never
 * (`pending`). The values are the test's own, handed to the page as it would receive them.
 * @typedef {Object} PlaneAnswer
 * @property {number} [status]
 * @property {unknown} [json]
 * @property {string} [text]
 * @property {readonly unknown[]} [ndjson]
 * @property {string | Uint8Array} [bytes]
 * @property {string} [type]
 * @property {boolean} [silent]
 * @property {boolean} [pending]
 */
/**
 * What the plane holds for one op: an answer, or a function of the request that answers (a promise of one, or none, which
 * leaves the op to the world's door, else to `ok(null)`).
 * @typedef {PlaneAnswer | ((req: PageRequest) => PlaneAnswer | undefined | Promise<PlaneAnswer | undefined>)} PlaneEntry
 */
/** @typedef {Readonly<{[op: string]: PlaneEntry}>} PlaneTable the plane's answers, by op */

/* answers: a value (`ok`), a refusal at the top level (`refused`) or in `result` (`refusedIn`), an HTTP error with no
   JSON (`httpError`), no answer (`silent`: the fetch throws) and never (`pending`). Each is a `PlaneAnswer`; their answers
   are left to the reader, not stated: the tests mix them with other values in lists of cases (frame.test.mjs, R35), where a
   stated answer would make the reader's complaint about the mixed list a refusal (ARCH: a conversion leaves unstated what a
   provider cannot yet take). */
/** @template T @param {T} result @param {number} [status] */
export const ok = (result, status = 200) => ({ status, json: { ok: true, result } });
// fixtures-own: input the refusal envelope this harness builds for the code a test feeds it: the code is the test's input, not a module's answer
/**
 * @param {string} code @param {string | null} [translation] @param {number} [status]
 * @param {Readonly<{[member: string]: unknown}>} [extra] more members of the envelope
 */
export const refused = (code, translation, status = 400, extra = {}) => ({ status, json: { ok: false, reason: code, code, ...(translation ? { translation } : {}), ...extra } });
/** @param {string} code @param {string | null} [translation] */
export const refusedIn = (code, translation) => ({ status: 200, json: { ok: true, result: { ok: false, reason: code, code, ...(translation ? { translation } : {}) } } });
/** @param {number} [status] */
export const httpError = (status = 500) => ({ status, text: "boom" });
export const silent = Object.freeze({ silent: true });
/** @param {readonly unknown[]} events @param {number} [status] @returns {PlaneAnswer} */
export const ndjson = (events, status = 200) => ({ status, ndjson: events });
/** @param {string | Uint8Array} data @param {string} [type] @returns {PlaneAnswer} */
export const bytes = (data, type = "application/pdf") => ({ status: 200, bytes: data, type });
export const pending = Object.freeze({ pending: true });

/**
 * One way a request disagrees with its owner's declaration: a field the op does not accept, or a required one missing.
 * @typedef {{kind: "unknown" | "missing", field: string}} FieldMismatchRow
 */
/**
 * What a `FieldMismatch` carries beside its message.
 * @typedef {{screen: string, op: string, mismatches: FieldMismatchRow[]}} FieldMismatchDetail
 */
/** An owner's row with its `fields` present, as `isRow` finds it. @typedef {OpDeclaration & {fields: object}} DeclaredRow */
/**
 * What the field guard reads of a request (R104): its query and its body, and nothing else of it. The body is the page's own
 * run-time value, of no kind the module states.
 * @typedef {{readonly query?: Readonly<{[name: string]: string}>, readonly body?: any}} RequestFields
 */

/* R104 (K4164 goal 3, K4168): every op request the page makes is compared with the `fields` its owner declares for that op
   (`DECLARED_OPS`: `{accepts: [...], requires: [...]}`, a `requires` entry that is a list satisfied by any one alternative).
   A field the op does not accept, or a required one missing, throws `FieldMismatch` in the page's `fetch` (the shell shows
   "no answer") and fails the test that pressed the act: the next `settle()` (every `click` and `boot` ends in one) rethrows it.
   An op with no owner declaration is let through and counted. The owners' rows are the collector's (`test-support`'s
   `declaredOpsOf`, R16): `collectOwnerRows` is its one seam here, never a second copy of the collection; a test passes
   fixture rows as `boot({declared})`. */
export class FieldMismatch extends Error {
  /** @param {string} message @param {FieldMismatchDetail} detail */
  constructor(message, detail) {
    super(message);
    this.name = "FieldMismatch";
    /** @type {string} the screen whose page sent the request */
    this.screen = detail.screen;
    /** @type {string} the op the request named */
    this.op = detail.op;
    /** @type {FieldMismatchRow[]} each way the request disagrees with its owner's declaration */
    this.mismatches = detail.mismatches;
  }
}
const COLLECTED = await declaredOpsOf(fileURLToPath(new URL("../../../../", import.meta.url)));
/* the owners' rows, `{op: declaration}`, as `test-support`'s one collector finds them; an op it lists as a duplicate fails (`declared.test.mjs`) */
/** @returns {{op: string, owners: string[]}[]} */
export const collectedDuplicates = () => COLLECTED.duplicates.slice();
/** @returns {DeclaredOps} */
export function collectOwnerRows() { return COLLECTED.ops; }
/* a stand-in's `send` for a real op: the fields its owner requires, read through the collector (K3268) and carried into the page as
   data, with `extra` (an expression of view, el and cs) over them. A screen's function is self-contained, so it is built from source. */
/** @param {string} op @param {string} [extra] the source of an expression of `view`, `el`, `cs` and `extra` @returns {ScreenFn} */
export const fitSend = (op, extra = "{}") => /** @type {ScreenFn} */ (new Function("view", "el", "cs", "extra", `return { body: Object.assign(${JSON.stringify(declaredFit(op))}, ${extra}) };`));
/* a request body a stand-in screen sends for a real op: exactly the fields its owner requires (the first alternative of a list), read
   through the collector and never copied by hand (K3268), with `extra` over them */
/** @param {string} op @param {Readonly<{[field: string]: unknown}>} [extra] @returns {{[field: string]: unknown}} */
export function declaredFit(op, extra = {}) {
  const row = COLLECTED.ops[op];
  /** @type {{[field: string]: unknown}} */
  const body = {};
  if (row && row.fields) for (const need of row.fields.requires || []) { const f = Array.isArray(need) ? need[0] : need; body[f] = "x"; }
  return { ...body, ...extra };
}
/** @param {OpDeclaration | undefined} r @returns {r is DeclaredRow} */
const isRow = (r) => !!(r && typeof r === "object" && r.fields && typeof r.fields === "object");
/** @param {readonly (string | readonly string[])[] | undefined} list @returns {string[]} */
const flat = (list) => (Array.isArray(list) ? list : []).flatMap((/** @type {string | readonly string[]} */ x) => (typeof x === "string" ? [x] : x));
/* the field names a request carries: its query (less the marks the shell adds) and a JSON object body */
/** @param {RequestFields} req @returns {Set<string>} */
export function fieldsOf(req) {
  const names = new Set(Object.keys(req.query || {}).filter((k) => k !== "op" && k !== "background"));
  const b = req.body;
  if (b && typeof b === "object" && !Array.isArray(b) && !(b instanceof Uint8Array) && !(typeof Blob !== "undefined" && b instanceof Blob)) for (const k of Object.keys(b)) names.add(k);
  return names;
}
/* `[{kind: "unknown" | "missing", field}]` for one request against one owner row */
/** @param {RequestFields} req @param {DeclaredRow} row @returns {FieldMismatchRow[]} */
export function fieldMismatches(req, row) {
  const sent = fieldsOf(req);
  const accepted = new Set([...flat(row.fields.accepts), ...flat(row.fields.requires)]);
  /** @param {string} f @returns {boolean} */
  const present = (f) => (req.body && typeof req.body === "object" && req.body[f] !== undefined) || (req.query && req.query[f] !== undefined);
  /** @type {FieldMismatchRow[]} */
  const out = [];
  /* B18: the `reason` the shell adds to a Reasoned act's body (R11, R107) is a shell mark like `op` and `background`, never an
     unknown field; when the owner declares `reason` (an act's own `reasonField`) it is checked as any field is */
  for (const f of sent) if (!accepted.has(f) && f !== "reason") out.push({ kind: "unknown", field: f });
  for (const need of Array.isArray(row.fields.requires) ? row.fields.requires : []) {
    const alt = Array.isArray(need) ? need : [need];
    if (!alt.some(present)) out.push({ kind: "missing", field: alt.join(" or ") });
  }
  return out;
}
/** @type {FieldMismatch[]} */
const unsettled = [];
/** @type {Map<string, number>} */
const undeclared = new Map();
/* the ops that went out with no owner declaration, counted over the process (R104: `declared N of M ops`) */
/** @returns {Map<string, number>} */
export const undeclaredOps = () => new Map(undeclared);

/* a plane's `queue` answer for a list of items: the count (R93) when asked for it, else the list, as the queue answers both */
/** @template T @param {readonly T[]} items @returns {(req: PageRequest) => PlaneAnswer} */
export const queueOf = (items) => (req) => (req.query && req.query.count ? ok({ ok: true, member: "mai", count: items.length }) : ok({ items }));
/**
 * The frame's own reads, answered by default.
 * @type {Readonly<{whoami: PlaneAnswer, infolevel: PlaneAnswer, assistantstate: PlaneAnswer, accountreference: PlaneAnswer,
 *   subscriptionsignin: PlaneAnswer, groupkeystate: PlaneAnswer, version: PlaneAnswer}>}
 */
export const FRAME = Object.freeze({
  whoami: ok(MEMBER),
  infolevel: ok({ level: "prompt", set_at: null, asked_at: null }),
  assistantstate: ok({ on: false }),
  accountreference: ok({ held: false }),
  subscriptionsignin: ok({ connected: false }),
  groupkeystate: ok({ on: false }),
  version: { status: 200, text: "build-1\n" },
});
/**
 * The session record interface-shell R32 keeps in localStorage: `t` the token, `e` its expiry in milliseconds (0 when none),
 * `d` the device kind, `w` the handle signed in with.
 * @typedef {{t: string, e: number, d: string, w: string}} SessionRecord
 */
/* The session record interface-shell R32 keeps in localStorage under `SESSION_STORE_KEY`: `{t, e, d, w}`. */
/** @type {Readonly<SessionRecord>} */
export const SESSION = Object.freeze({ t: "tok-1", e: 0, d: "own", w: "mai" });
/** @type {string} */
export const STORE_KEY = "bio-session";

/* One response as the door makes it (answer-envelope R6): a fresh nonce in every slot. */
/** @param {string} html @param {string} [nonce] @returns {string} */
export function served(html, nonce = "n0nce") { return html.split(NONCE_SLOT).join(nonce); }
/* the shell's script of a page: the external script (R1, fix round 3) is `interfaceScript` over the screens and guide the page was built from;
   a page that still holds an inline script (another module's HTML) gives that text */
/** @param {string} html @param {readonly Screen[]} [screens] @param {PageOptions} [options] @returns {string} */
export const scriptOf = (html, screens, options = {}) => {
  if (screens !== undefined) return interfaceScript(screens, options);
  const at = html.lastIndexOf("<script");
  if (/<script\b[^>]*\bsrc=/i.test(html.slice(at, html.indexOf(">", at) + 1))) throw new Error("scriptOf: the page's script is external; pass the screens it was built from");
  return html.slice(html.indexOf(">", at) + 1, html.lastIndexOf("</script>"));
};

/** @returns {Promise<void>} */
const tick = () => new Promise((r) => setImmediate(r));
/* a world's door answers after real asynchronous work (hashing, the store's SQL), which a count of ticks does not wait for: `settle` also waits
   while a `door` call is in flight, and until none was started in the last ten ticks */
let doorBusy = 0, doorStarted = 0;
/** A function of the request that reaches a world's door (a test's wrapper of its answer): `settle` waits for it while it works.
 * @template R
 * @param {(req: PageRequest) => Promise<R>} f @returns {(req: PageRequest) => Promise<R>} */
export const counted = (f) => async (...args) => { doorBusy++; doorStarted++; try { return await f(...args); } finally { doorBusy--; } };
/** @param {number} [n] @returns {Promise<void>} */
export async function settle(n = 40) {
  for (let i = 0; i < n; i++) await tick();
  for (let seen = -1; doorBusy > 0 || seen !== doorStarted;) { seen = doorStarted; for (let i = 0; i < 10; i++) await tick(); }
  /* R104: a request that did not match its owner's declaration fails the test that sent it */
  if (unsettled.length) { const e = unsettled[0]; unsettled.length = 0; throw e; }
}

/**
 * The IndexedDB stand-in's databases: by name, each a Map of object stores, each a Map of key to value.
 * @typedef {Map<string, Map<string, Map<unknown, unknown>>>} IdbDatabases
 */
/**
 * One request of the IndexedDB stand-in: its `result` once it succeeds, its `error` once it fails.
 * @template T
 * @typedef {{result: T | undefined, error?: unknown, onsuccess: (() => void) | null, onerror: (() => void) | null}} IdbRequest
 */
/**
 * One object store of the stand-in, as a transaction hands it: values are structured clones.
 * @typedef {{get: (k: unknown) => IdbRequest<unknown>, put: (v: unknown, k: unknown) => IdbRequest<unknown>, delete: (k: unknown) => IdbRequest<undefined>}} IdbStore
 */
/**
 * An open database of the stand-in.
 * @typedef {{createObjectStore: (n: string) => object, transaction: (n: string) => {objectStore: () => IdbStore}}} IdbDatabase
 */
/**
 * The open request of the stand-in, which also tells of an upgrade.
 * @typedef {{result: IdbDatabase | undefined, onsuccess: (() => void) | null, onerror: (() => void) | null, onupgradeneeded: (() => void) | null}} IdbOpenRequest
 */
/**
 * The IndexedDB stand-in: its databases (`dbs`) and `open`.
 * @typedef {{dbs: IdbDatabases, open: (name: string) => IdbOpenRequest}} FakeIndexedDB
 */
/* A small IndexedDB stand-in (R40): databases kept in `dbs` (a Map shared across boots to stand for a reload), each a
   Map of object stores; values are structured clones, so a CryptoKey is kept as the browser keeps it. */
/** @param {IdbDatabases} [dbs] @returns {FakeIndexedDB} */
export function fakeIndexedDB(dbs = new Map()) {
  /** @param {() => void} f */
  const later = (f) => setImmediate(f);
  /** @template T @param {() => T} fn @returns {IdbRequest<T>} */
  const request = (fn) => {
    /** @type {IdbRequest<T>} */
    const r = { result: undefined, onsuccess: null, onerror: null }; later(() => { try { r.result = fn(); if (r.onsuccess) r.onsuccess(); } catch (e) { r.error = e; if (r.onerror) r.onerror(); } }); return r; };
  return {
    dbs,
    open(name) {
      /** @type {IdbOpenRequest} */
      const r = { result: undefined, onsuccess: null, onerror: null, onupgradeneeded: null };
      later(() => {
        const fresh = !dbs.has(name);
        if (fresh) dbs.set(name, new Map());
        const stores = /** @type {Map<string, Map<unknown, unknown>>} set just above when absent */ (dbs.get(name));
        r.result = {
          createObjectStore(n) { if (!stores.has(n)) stores.set(n, new Map()); return {}; },
          transaction(n) {
            if (!stores.has(n)) throw new Error("no store " + n);
            const m = /** @type {Map<unknown, unknown>} held, as the line above checks */ (stores.get(n));
            return { objectStore: () => ({
              get: (k) => request(() => (m.has(k) ? structuredClone(m.get(k)) : undefined)),
              put: (v, k) => request(() => { m.set(k, structuredClone(v)); return k; }),
              delete: (k) => request(() => { m.delete(k); return undefined; }),
            }) };
          },
        };
        if (fresh && r.onupgradeneeded) r.onupgradeneeded();
        if (r.onsuccess) r.onsuccess();
      });
      return r;
    },
  };
}

/**
 * One request the page made, as the harness records it: its address, op (null for none), when (`performance.now()`), its
 * query, the `init` the page passed to `fetch`, its headers, its body (parsed when it is JSON text, else as sent) and method.
 * `init` and `body` are the page's own run-time values, of no kind the module states.
 * @typedef {Object} PageRequest
 * @property {string} url
 * @property {string | null} op
 * @property {number} at
 * @property {{[name: string]: string}} query
 * @property {any} init
 * @property {{[name: string]: string}} headers
 * @property {any} body
 * @property {string} method
 */
/**
 * The page's fake clock: its timers, the time on it (`at`, milliseconds since boot), and `tick(ms)`, which runs every timer
 * due in `ms`, settling after each; `tickActive(ms)` ticks while the member keeps working (a key every ten minutes).
 * @typedef {Object} PageClock
 * @property {(f: () => void, ms?: number) => number} setTimeout
 * @property {() => number} at
 * @property {(id: number) => void} clearTimeout
 * @property {() => number} pending
 * @property {(ms: number) => Promise<void>} tick
 * @property {(ms: number) => Promise<void>} tickActive
 */
/**
 * The page's address: its path and hash (`history` moves them), and `assign`, which records the address it is sent to; a
 * test that watches the page reload sets `reload`.
 * @typedef {{pathname: string, hash: string, origin: string, assign: (u: string) => number, reload?: () => void}} PageLocation
 */
/**
 * An object URL the page made (`URL.createObjectURL`), of the page's own blob, and whether it was released.
 * @typedef {{url: string, blob: any, released: boolean}} ObjectUrl
 */
/**
 * A file the page saved (a download link clicked): its name, its object URL and that URL's blob (the page's own, none
 * where the link names no URL the page made), and whether it was released.
 * @typedef {{name: string | null, url: string | null, blob: any, released: boolean}} SavedFile
 */
/** Pages sharing one browser's localStorage, as tabs do (R32). @typedef {{local: Map<string, string>, pages: Page[]}} TabGroup */
/**
 * The page `boot` answers. `doc` is its document (the stand-in, on which the page and its tests also set `scrolledTo` and
 * `hidden`, which the stand-in does not declare), `win` the window the harness builds for it: the page's own
 * run-time, the browser's host, of no kind the module states (decision "Language facilities the tool leaves unclassified").
 * `requests` are the op requests it made and `polls` its version polls; `root()` the shell's root element; `store` is the
 * tab's sessionStorage and `local` its localStorage; `assigned` the addresses `location.assign` was sent to; `objectUrls`
 * and `files` the object URLs it made and the files it saved; `idb` the IndexedDB stand-in's databases; `byOp(op)` the
 * requests of one op. `click`, `choose`, `fire` and `back` act as a member does, and each but `fire` settles after.
 * @typedef {Object} Page
 * @property {Document & {scrolledTo?: Element | null, hidden?: boolean}} doc
 * @property {any} win
 * @property {string} html
 * @property {PageRequest[]} requests
 * @property {PageRequest[]} polls
 * @property {() => Element} root
 * @property {PageClock} clock
 * @property {(n?: number) => Promise<void>} settle
 * @property {(el: Element | string | null) => Promise<Element>} click
 * @property {(el: Element | string | null) => Promise<Element>} choose
 * @property {(el: Element, type: string, init?: Readonly<{[member: string]: unknown}>) => boolean} fire
 * @property {(path: string) => Promise<void>} back
 * @property {string[]} assigned
 * @property {Map<string, string>} store
 * @property {Map<string, string>} local
 * @property {PageLocation} location
 * @property {ObjectUrl[]} objectUrls
 * @property {SavedFile[]} files
 * @property {IdbDatabases} idb
 * @property {(op: unknown) => PageRequest[]} byOp
 */
/**
 * What `boot` takes; each member may be absent, and an absent one takes its default: `screens` none, `plane` none (the
 * frame's own reads answered by default, `FRAME`), `session` `SESSION` (null: none), `path` `/app`, `hash` none, `phone`
 * false, `local` none (localStorage's starting entries), `localThrows` false (true: every `cs-` key throws; a function: the
 * keys it names), `tabStore` a fresh sessionStorage (a Map, an earlier page's `store`), `tabThrows` false, `html` the page
 * `interfacePage(screens)` serves, `run` true (false: the page's script is not run), `tabs` none (a `tabs()` group), `idb` a
 * fresh store, `guide` none, `testInstance` false, `version` none, `door` none (the world's door), `declared` the owners'
 * rows (`collectOwnerRows()`), `now` the real clock. A `session` a test makes may lack `d` and `w`. `plane`, `path`, `hash`
 * and `html` are left loose (`any`): the tests build them from lists of mixed cases (frame.test.mjs, b17.test.mjs), which a
 * stated kind would refuse there and nothing here can take (ARCH: a conversion leaves unstated what a provider cannot yet
 * take); `plane` holds a `PlaneEntry` for each op.
 * @typedef {Object} BootOptions
 * @property {readonly Screen[]} [screens]
 * @property {any} [plane]
 * @property {{t: string, e: number, d?: string, w?: string} | null} [session]
 * @property {any} [path]
 * @property {any} [hash]
 * @property {boolean} [phone]
 * @property {Readonly<{[key: string]: string}>} [local]
 * @property {boolean | ((key: string) => boolean)} [localThrows]
 * @property {Map<string, string> | null} [tabStore]
 * @property {boolean} [tabThrows]
 * @property {any} [html]
 * @property {boolean} [run]
 * @property {TabGroup | null} [tabs]
 * @property {IdbDatabases} [idb]
 * @property {Guide | null} [guide]
 * @property {boolean} [testInstance]
 * @property {string | null} [version]
 * @property {((req: PageRequest) => Promise<unknown>) | null} [door]
 * @property {DeclaredOps} [declared]
 * @property {number | null} [now]
 */

/**
 * Boot the page at `path` with `screens` registered, over `plane` (an op's answer, or `(req) => answer`).
 * `door` is the world's door (a function of the request); `session` is the record R32 keeps in localStorage (null for none); `testInstance` is `interfacePage`'s option (R58); `tabs` (from `tabs()`) shares one localStorage
 * among pages, each told of the others' writes by the storage event; `idb` is the IndexedDB stand-in's store.
 * `now` is the time, in milliseconds, the page's clock starts at (the real clock when absent): a world's sessions are signed in on
 * the world's own clock, so a page booted over a world starts at `world.now()` (`world.mjs`' `bootAs`), or it sees them expired.
 * Answers `{doc, win, requests, root, clock, settle, click, choose, fire, back, assigned, store, local, byOp, location, ...}`:
 * `store` is the tab's sessionStorage, `local` its localStorage.
 * @param {BootOptions} [options]
 * @returns {Promise<Page>}
 */
export async function boot({ screens = [], plane = {}, session = SESSION, path = "/app", hash = "", phone = false, local = {}, localThrows = false, tabStore = null, tabThrows = false, html, run = true, tabs: group = null, idb = new Map(), guide = null, testInstance = false, version = null, door = null, declared = collectOwnerRows(), now: startAt = null } = {}) {
  /** @type {PageOptions} */
  const options = { ...(guide ? { guide } : {}), ...(testInstance ? { testInstance } : {}), ...(version ? { version } : {}) };
  html = html || served(interfacePage(screens, options));
  const doc = documentOf(html);
  /** @type {PageRequest[]} */
  const requests = [];
  /** @type {PageRequest[]} */
  const polls = [];
  /* `door` (store-request R18: `storeWorld().boot(as).door`) answers every op the `plane` table does not; with a door the frame's
     defaults are not used, the world answers `whoami`, `groupidentity` and the rest itself (op-tables §2); only the version poll is the harness's */
  /** @type {PlaneTable} */
  const answers = { ...(door ? { version: FRAME.version } : FRAME), ...plane };
  /** @param {string} url @param {any} [init] the page's own `fetch` options */
  const fetch = async (url, init = {}) => {
    const u = new URL(url, "https://group.example");
    /* R92: the version poll is a plain-text address of its own, not an op */
    const op = u.pathname === "/version" ? "version" : u.searchParams.get("op");
    /** @type {PageRequest} */
    const req = { url: String(url), op, at: performance.now(), query: Object.fromEntries(u.searchParams), init, headers: { ...(init.headers || {}) },
      body: init.body === undefined ? undefined : typeof init.body === "string" ? safeJson(init.body) : init.body, method: init.method || "GET" };
    /* R92: the version poll is a plain-text address of its own, no op: kept apart from `requests`, which are the op door's */
    (op === "version" ? polls : requests).push(req);
    /* R104: the request against its owner's declaration; an op with none is let through and counted */
    if (op && op !== "version") {
      const row = declared[op];
      if (!isRow(row)) undeclared.set(op, (undeclared.get(op) || 0) + 1);
      else {
        const bad = fieldMismatches(req, row);
        if (bad.length) {
          const screen = (/^\/app\/([^/]+)/.exec(location.pathname) || [])[1] || "home";
          const err = new FieldMismatch(`${screen}: ${op} ` + bad.map((b) => (b.kind === "unknown" ? `sent ${b.field}, which the op does not accept` : `is missing the required ${b.field}`)).join("; "), { screen, op, mismatches: bad });
          unsettled.push(err);
          throw err;
        }
      }
    }
    /** @type {any} the plane's answer: narrowed below, but read in the response's functions, where a `let` keeps no narrowing */
    let a = answers[/** @type {string} `answers.null` is no op's */ (op)];
    if (typeof a === "function") a = await a(req);
    if (a === undefined && door) a = await counted(door)(req);
    if (a === undefined) a = ok(null);
    if (a.pending) return new Promise(() => {});
    if (a.silent) throw new TypeError("Failed to fetch");
    return { status: a.status, ok: a.status >= 200 && a.status < 300,
      headers: { get: (/** @type {string} */ h) => (h.toLowerCase() === "content-type" ? (a.ndjson !== undefined ? "application/x-ndjson" : a.bytes !== undefined ? a.type : a.json !== undefined ? "application/json" : "text/plain") : null) },
      text: async () => (a.text !== undefined ? a.text : a.ndjson !== undefined ? a.ndjson.map((/** @type {unknown} */ e) => (typeof e === "string" ? e : JSON.stringify(e))).join("\n") + "\n" : JSON.stringify(a.json ?? "")),
      blob: async () => new Blob([a.bytes ?? ""], { type: a.type || "" }),
      json: async () => { if (a.json === undefined) throw new SyntaxError("not JSON"); return JSON.parse(JSON.stringify(a.json)); } };
  };
  /** @type {{f: (() => void) | null, at: number, id: number}[]} */
  const timers = [];
  let now = 0;
  const clock = {
    /** @type {(f: () => void, ms?: number) => number} */
    setTimeout: (f, ms = 0) => { const t = { f, at: now + ms, id: timers.length + 1 }; timers.push(t); return t.id; },
    at: () => now,
    /** @type {(id: number) => void} */
    clearTimeout: (id) => { const t = timers.find((x) => x.id === id); if (t) t.f = null; },
    pending: () => timers.filter((t) => t.f).length,
    /** @param {number} ms */
    async tick(ms) { const end = now + ms; for (;;) { const due = timers.filter((t) => t.f && t.at <= end).sort((a, b) => a.at - b.at)[0]; if (!due) break; now = due.at; const f = /** @type {() => void} the filter keeps only the timers that hold one */ (due.f); due.f = null; f(); await settle(5); } now = end; },
  };
  /** @type {string[]} */
  const assigned = [];
  /* `tabStore` (a Map, from an earlier page's `store`) is the same tab's sessionStorage carried to a page load that follows; `tabThrows` a sessionStorage that denies every use (G12b) */
  const store = tabStore || new Map();
  const localMap = group ? group.local : new Map();
  for (const [k, v] of Object.entries(local)) localMap.set(k, v);
  if (session) localMap.set(STORE_KEY, JSON.stringify(session));
  else if (!group) localMap.delete(STORE_KEY);
  /** @type {PageLocation} */
  const location = { pathname: path, hash, origin: "https://group.example", assign: (u) => assigned.push(u) };
  /** @param {unknown} u */
  const go = (u) => { const at = String(u).indexOf("#"); location.pathname = at < 0 ? String(u) : String(u).slice(0, at); location.hash = at < 0 ? "" : String(u).slice(at); };
  /** @type {{[type: string]: ((event: any) => void)[]}} */
  const listeners = {};
  /** @type {ObjectUrl[]} */
  const objectUrls = [];
  /** @type {SavedFile[]} */
  const files = [];
  /** @param {string} key */
  const tell = (key) => { if (group) for (const other of group.pages) if (other.win !== win) for (const f of other.win.listeners.storage || []) f({ key }); };
  /** @type {(key: string) => boolean} */
  const throwsFor = typeof localThrows === "function" ? localThrows : localThrows ? (k) => /^cs-/.test(k) : () => false;
  const win = {
    document: doc, fetch, location,
    history: { pushState: (/** @type {unknown} */ s, /** @type {unknown} */ t, /** @type {unknown} */ u) => go(u), replaceState: (/** @type {unknown} */ s, /** @type {unknown} */ t, /** @type {unknown} */ u) => go(u) },
    sessionStorage: { getItem: (/** @type {string} */ k) => { if (tabThrows) throw new Error("denied"); return store.get(k) ?? null; }, setItem: (/** @type {string} */ k, /** @type {unknown} */ v) => { if (tabThrows) throw new Error("denied"); store.set(k, String(v)); }, removeItem: (/** @type {string} */ k) => { if (tabThrows) throw new Error("denied"); store.delete(k); } },
    localStorage: {
      getItem: (/** @type {string} */ k) => { if (throwsFor(k)) throw new Error("denied"); return localMap.get(k) ?? null; },
      setItem: (/** @type {string} */ k, /** @type {unknown} */ v) => { if (throwsFor(k)) throw new Error("denied"); localMap.set(k, String(v)); tell(k); },
      removeItem: (/** @type {string} */ k) => { if (throwsFor(k)) throw new Error("denied"); localMap.delete(k); tell(k); },
    },
    indexedDB: fakeIndexedDB(idb),
    matchMedia: () => ({ matches: phone, addEventListener() {} }),
    addEventListener: (/** @type {string} */ t, /** @type {(event: any) => void} */ f) => (listeners[t] ||= []).push(f),
    removeEventListener: (/** @type {string} */ t, /** @type {(event: any) => void} */ f) => { listeners[t] = (listeners[t] || []).filter((x) => x !== f); },
    listeners,
    crypto: webcrypto, btoa, atob,
    URL: { createObjectURL: (/** @type {unknown} */ blob) => { const url = "blob:https://group.example/" + (objectUrls.length + 1); objectUrls.push({ url, blob, released: false }); return url; },
           revokeObjectURL: (/** @type {string} */ url) => { const u = objectUrls.find((x) => x.url === url); if (u) u.released = true; } },
  };
  const origCreate = doc.createElement.bind(doc);
  doc.createElement = (/** @type {string} */ t) => { const el = origCreate(t); if (t === "a") el.click = () => files.push({ name: el.getAttribute("download"), url: el.getAttribute("href"), blob: (objectUrls.find((u) => u.url === el.getAttribute("href")) || {}).blob, released: false }); return el; };
  doc.defaultView = win;
  const root = () => doc.getElementById("cs-root");
  /* the browser's radio-group semantics (G77, fix round 7): a radio that is chosen unchecks the others of its name; `choose` is a member's click
     on a box, which fires `change` only when the box was not already checked (a checked radio pressed again changes nothing) */
  /** @type {(el: Element, type: string, init?: Readonly<{[member: string]: unknown}>) => boolean} */
  const fire = (el, type, init = {}) => {
    if ((type === "change" || type === "click") && el.localName === "input" && el.type === "radio" && el.getAttribute("name") && (type === "change" || !el.checked)) {
      for (const o of doc.querySelectorAll('input[type="radio"]')) if (o !== el && o.getAttribute("name") === el.getAttribute("name")) o.checked = false;
      el.checked = true;
    }
    return el.dispatchEvent(new Event(type, { bubbles: true, target: el, ...init }));
  };
  /* `el`'s kind is left to the page's (`Page`): `root().querySelector` states no answer of its own yet (`dom.mjs`) */
  const choose = async (el) => {
    if (typeof el === "string") el = root().querySelector(el);
    if (!el) throw new Error("nothing to choose");
    if (!(el.type === "radio" && el.checked)) { if (el.type !== "radio") el.checked = !el.checked; else fire(el, "click"); fire(el, "change"); }
    await settle();
    return el;
  };
  const click = async (el) => { if (typeof el === "string") el = root().querySelector(el); if (!el) throw new Error("nothing to click"); fire(el, "click"); await settle(); return el; };
  /** @type {(path2: string) => Promise<void>} */
  const back = async (path2) => { go(path2); for (const f of listeners.popstate || []) f({}); await settle(); };
  /* the page as it is answered: `byOp` and the clock's `tickActive` are added just below, before it is handed out */
  const page = /** @type {Page} */ ({ doc, win, html, requests, polls, root, clock, settle, click, choose, fire, back, assigned, store, local: localMap, location, objectUrls, files, idb });
  if (group) group.pages.push(page);
  if (run) {
    /* the page's clock is the fake one: `Date.now()` advances with `clock.tick` (cs.now, K3002) */
    const base = startAt == null ? Date.now() : startAt;
    const FakeDate = class extends Date { static now() { return base + clock.at(); } };
    new Function("window", "setTimeout", "clearTimeout", "Date", scriptOf(html, screens, options))(win, clock.setTimeout, clock.clearTimeout, FakeDate);
    await settle();
  }
  page.byOp = (op) => (op === "version" ? polls : requests).filter((r) => r.op === op);
  /* R33: the clock run while the member keeps working (a key pressed every ten minutes), so a test that runs the page
     for days is not locked or signed out by the idle limits */
  clock.tickActive = async (/** @type {number} */ ms) => { let left = ms; while (left > 0) { const step = Math.min(left, 10 * 60 * 1000); doc.body.dispatchEvent(new Event("keydown", { bubbles: true, key: "Shift" })); await clock.tick(step); left -= step; } };
  return page;
}
/* Pages sharing one browser's localStorage, as tabs do (R32). */
/** @returns {TabGroup} */
export const tabs = () => ({ local: new Map(), pages: [] });
/** @param {string} s @returns {unknown} */
const safeJson = (s) => { try { return JSON.parse(s); } catch { return s; } };

/* R15: every element carrying an explanation inside another that carries one */
/** @param {Element} root @returns {Element[]} */
export const nestedTips = (root) => root.querySelectorAll("[data-tip]").filter((e) => e.parentElement && e.parentElement.closest("[data-tip]"));

/* R22: a control's accessible name: its aria-label, its text, or its label */
/** @param {Element} el @param {Document} doc @returns {string} */
export function accessibleName(el, doc) {
  if (el.getAttribute("aria-label")) return el.getAttribute("aria-label").trim();
  if (el.getAttribute("aria-labelledby")) return el.getAttribute("aria-labelledby").split(/\s+/).map((id) => (doc.getElementById(id) || { textContent: "" }).textContent).join(" ").trim();
  if (["input", "select", "textarea"].includes(el.localName)) {
    const l = el.id ? doc.querySelectorAll("label").find((x) => x.getAttribute("for") === el.id) : null;
    const wrap = el.closest("label");
    return ((l || wrap || { textContent: "" }).textContent || "").trim();
  }
  return (el.textContent || "").trim();
}
/** @param {Element} root @returns {Element[]} */
export const controls = (root) => root.querySelectorAll("a[href], button, input, select, textarea, [role=separator]");
