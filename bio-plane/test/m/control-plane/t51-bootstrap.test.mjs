/* control-plane R122 (fix round 4, P9; K4429): THE PAGE'S BOOTSTRAP IS READ ONCE PER LOAD. Over Miniflare and the real plane, the founder
   signed in through the real `login`, the real served `/app` page (the screen modules and the shell) booted on interface-shell's document
   stand-in, every request it makes answered by the same plane: Home, the Queue and a Project each send exactly one `op=bootstrap` for the
   load, and a new load sends one again. The reads belong to the shell (cause-shell-4) and the screens: this is the seam test, through the
   door, and stays red by name until they merge. The door's part is `Server-Timing` (R121), which tells the count of each op's calls. */
import "./register-declared.mjs";
import "../../sandbox.mjs";
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { Miniflare } from "miniflare";
const { boot } = await import("../interface-shell/harness.mjs");
const { APP_SCREENS, GUIDE } = await import("./app-screens.mjs");
const { OPS } = await import("../../../src/op-declarations/index.mjs");
/** @import { Response as MfResponse } from "miniflare" */
/** @import { Page, PageRequest } from "../interface-shell/harness.mjs" */
/** @import { Element } from "../interface-shell/dom.mjs" */

/** The session record the interface keeps (interface-shell R32): `{t, e, d}`, as `boot` takes it. @typedef {{t: string, e: number, d?: string, w?: string}} SessionRecord */

/** A value the plane's door answered, read as a record by member (the plane's own answer, read back by its own tests).
 * @param {unknown} v
 * @returns {{readonly [k: string]: unknown}}
 */
const rec = (v) => /** @type {{readonly [k: string]: unknown}} the plane's own JSON answer */ (v);
/** A member of an answer by its path, read as `v.a.b` reads it (a member of a missing value throws as it did).
 * @param {unknown} v
 * @param {...string} path
 * @returns {unknown}
 */
const get = (v, ...path) => path.reduce((o, k) => rec(o)[k], v);
/** A member read as `v?.k` reads it: undefined when the value is missing.
 * @param {unknown} v
 * @param {string} k
 * @returns {unknown}
 */
const maybe = (v, k) => (v === null || v === undefined ? undefined : rec(v)[k]);
/** A value that is there, or the TypeError reading `what` of it threw before.
 * @template T
 * @param {T | null | undefined} v
 * @param {string} what
 * @returns {T}
 */
const must = (v, what) => { if (v === null || v === undefined) throw new TypeError(`Cannot read properties of ${v} (reading '${what}')`); return v; };
/** A request's headers as the page or this file made them (a record by name), as the pairs `fetch` takes: each name with its value as text, as `fetch` reads it.
 * @param {unknown} v
 * @returns {[string, string][]}
 */
const headersOf = (v) => Object.entries(rec(v)).map(([name, x]) => [name, String(x)]);
/** A request's body as the page or this file made it, as `fetch` takes it: a text or bytes as they are, none as none, and
 *  any other value as its text, which is how `fetch` sends it.
 * @param {unknown} v
 * @returns {string | Uint8Array | ArrayBuffer | null}
 */
const bodyOf = (v) => (v === null || typeof v === "string" || v instanceof Uint8Array || v instanceof ArrayBuffer ? v : String(v));
/* What interface-shell hands over with no kind stated, each read here in one place: what the page handed `fetch` for a
   request (the page's own run-time value: of no kind yet, read member by member), and its document stand-in's
   `getElementById`, which answers an Element or null (dom.mjs says so in words). */
/** @param {PageRequest} r @returns {unknown} */
const sentInit = (r) => r.init;
/** @param {Page} p @param {string} id @returns {Element | null} */
const byId = (p, id) => p.doc.getElementById(id);

const SRC = fileURLToPath(new URL("../../../src/plane/index.mjs", import.meta.url));
const ADM = "adm-e2e122-0123456789abcdef", PASSWORD = "the founder's long password, R122";
const ORIGIN = "https://group.example";
/** @param {number} ms @returns {Promise<void>} */
const later = (ms) => new Promise((r) => setTimeout(r, ms));

const mf = new Miniflare({
  modules: true, modulesRoot: "/", scriptPath: SRC, script: readFileSync(SRC, "utf8"),
  modulesRules: [{ type: "ESModule", include: ["**/*.mjs"] }],
  compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
  durableObjects: { STORE: { className: "Store", useSQLite: true } }, r2Buckets: ["CAPTURES", "PUBLISHED"],
  bindings: { ADMIN_TOKEN: ADM, MEMBER_TOKEN: "mem-e2e122-0123456789abcdef", PROBE_TOKEN: "prb-e2e122-0123456789abcdef",
              VERSION: "4.7.1", INSTANCE_NAME: "e2e-town-122" },
});
after(() => mf.dispose());

/* A request the page makes, sent to the plane as it would leave a browser at the group's address. */
/** @param {string} url @param {unknown} [init] the `init` the page passed to `fetch` (interface-shell states no kind for it: the page's own) */
async function toPlane(url, init = {}) {
  const u = new URL(url, ORIGIN);
  let body = get(init, "body");
  if (body instanceof Blob) body = new Uint8Array(await body.arrayBuffer());
  /* the page's headers and body, handed on as the page made them: interface-shell states no kind for its `init` */
  return body === undefined ? mf.dispatchFetch(u.href, { method: String(get(init, "method") || "GET"), headers: headersOf(get(init, "headers") || {}) })
    : mf.dispatchFetch(u.href, { method: String(get(init, "method") || "GET"), headers: headersOf(get(init, "headers") || {}), body: bodyOf(body) });
}
/* The shell harness's answer shape (`{status, json}`, or bytes) from a real answer of the plane. */
/** @param {MfResponse} res */
async function answerOf(res) {
  const type = res.headers.get("content-type") || "";
  if (/json/.test(type)) return { status: res.status, json: await res.json() };
  return { status: res.status, bytes: new Uint8Array(await res.arrayBuffer()), type };
}
/* Every op the door declares, answered by the plane: the booted page's whole world is the real one. */
/* (K4826, K4787) the requests the plane has not yet answered are counted, so "the page has gone quiet" is a statement about work, never about how long a busy machine took */
let inflight = 0;
const real = Object.fromEntries(Object.keys(OPS).map((op) => [op, async (/** @type {PageRequest} */ req) => { inflight += 1; try { return await answerOf(await toPlane(req.url, sentInit(req))); } finally { inflight -= 1; } }]));
/** @param {string} s @returns {string} */
const sha = (s) => createHash("sha256").update(s).digest("hex");

/* The instance claimed, as an installer leaves it, and the founder signed in through the real `login` (R83). */
/** @type {SessionRecord | null} */
let session = null;
/** @returns {Promise<SessionRecord>} */
async function signIn() {
  if (session) return session;
  const claimed = await mf.dispatchFetch(`${ORIGIN}/api/?op=claim`, { method: "POST", body: JSON.stringify({ bootstrapToken: ADM, password: PASSWORD }) });
  assert.equal(claimed.status, 200, await claimed.clone().text());
  await claimed.arrayBuffer();
  const signed = await (await toPlane("/api/?op=login", { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ handle: "admin", password: PASSWORD, device: "own" }) })).json();
  assert.equal(get(signed, "ok"), true, JSON.stringify(signed));
  const r = get(signed, "result");
  assert.ok(r && get(r, "ok") === true && typeof get(r, "token") === "string" && String(get(r, "token")).length > 20, JSON.stringify(r));
  session = /** @type {SessionRecord} the plane's own login answer, read back by its own tests (R2) */ ({ t: get(r, "token"), e: get(r, "expires"), d: get(r, "device") });
  return session;
}
const auth = () => ({ authorization: `Bearer ${must(session, "t").t}` });
/** @param {string} url @param {{method?: string, headers?: {[name: string]: string}, body?: string}} [init] */
const asFounder = async (url, init = {}) => (await toPlane(url, { ...init, headers: { ...auth(), ...(init.headers || {}) } })).json();

/* The real served page at `path`, booted with `who` (a session record, or null for none), every request answered by
   the plane. */
/** @param {string} path @param {SessionRecord | null} [who] @returns {Promise<Page>} */
async function appAt(path, who = session) {
  const html = await (await mf.dispatchFetch(`${ORIGIN}${path}`)).text();
  const p = await boot({ screens: APP_SCREENS, guide: GUIDE, html, session: who, path, plane: real });
  await run(p);
  return p;
}
/* Runs the page until `ok()` holds, at most `ms` of wall time (the plane is real, so its answers take real time). */
/** @param {Page} p @param {() => unknown} ok @param {number} [ms] */
async function until(p, ok, ms = 15000) {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (ok()) return true; await p.settle(20); await later(10); }
  return ok();
}
/* Runs the page until it has gone quiet: no request unanswered and no new request for several rounds (the merged screens ask many reads, so a fixed
   number of rounds is a race, and a busy machine answers late: a round counts as quiet only when the plane owes the page no answer); bounded. */
/** @param {Page} p */
async function run(p) {
  let last = -1, stable = 0;
  for (let i = 0; i < 6000 && stable < 10; i++) {
    await p.settle(20); await later(10);
    stable = inflight === 0 && p.requests.length === last ? stable + 1 : 0; last = p.requests.length;
  }
  assert.equal(inflight, 0, "the plane owes the page no answer when the load is judged");
}
/** @param {Page} p */
const main = (p) => byId(p, "cs-main");
/** @param {Element | null} el an element of the page (interface-shell's document stand-in), read for its text */
const text = (el) => (el ? el.textContent : "").replace(/\s+/g, " ").trim();
/** @param {PageRequest} r */
const bearer = (r) => r.headers.Authorization || r.headers.authorization || "";
/** @param {Page} p @param {string} op */
const answered = (p, op) => {
  const sent = p.byOp(op);
  assert.ok(sent.length > 0, `${op} was asked`);
  for (const r of sent) assert.equal(bearer(r), `Bearer ${must(session, "t").t}`, `${op}: the session in the header`);
  return sent;
};
/* each op's count of the page's requests, in the order first asked, the op as text as an object's key holds it */
/** @param {readonly PageRequest[]} requests @returns {Map<string, number>} */
const countsOf = (requests) => {
  /** @type {Map<string, number>} */
  const n = new Map([]);
  for (const r of requests) n.set(String(r.op), (n.get(String(r.op)) ?? 0) + 1);
  return n;
};


/** @param {string} title @returns {Promise<unknown>} the project's id */
const promoteProject = async (title) => {
  const at = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  const md = ["---", "object_type: project", "schema: project@1", `title: ${JSON.stringify(title)}`, `objective: ${JSON.stringify(title)}`, "current_state: forming",
    "prior_state: null", `created: "${at}"`, `last_updated: "${at}"`, "references: []", "state_history: []", "---", "", "## Objective", "", "Find out.", "", "## Session Log", ""].join("\n");
  const t = Buffer.from(md);
  const r = await asFounder("/api/?op=promote", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({
    base: null, snapKey: `${at.replace(/[-:]/g, "")}_e2e122001`,
    meta: { object_type: "project", title, current_state: "forming", prior_state: null, created: at, last_updated: at },
    files: [{ path: "bundle.md", text: md, bytes: t.length, sha256: sha(md) }], register: [] }) });
  assert.equal(get(r, "ok") && maybe(get(r, "result"), "ok"), true, JSON.stringify(r).slice(0, 500));
  return get(r, "result", "bundleId");
};

test("R122 (the page's bootstrap is read once per load): Home, the Queue and a Project each send exactly one `op=bootstrap`; a new load sends one again (control)", async () => {
  await signIn();
  const project = await promoteProject("The bootstrap count");
  /** @type {[string, string][]} */
  const pages = [["Home", "/app"], ["the Queue", "/app/queue"], ["a Project", `/app/project/${encodeURIComponent(String(project))}`]];
  for (const [label, path] of pages) {
    const p = await appAt(path);
    assert.deepEqual(p.byOp("bootstrap").length, 1, `${label}: one \`bootstrap\` for the load, asked ${p.byOp("bootstrap").length} times (${p.requests.length} requests: `
      + JSON.stringify([...countsOf(p.requests)].filter(([, n]) => n > 1)) + " asked more than once)");
  }
  /* control: a new load of the same page sends one of its own */
  const again = await appAt("/app");
  assert.equal(again.byOp("bootstrap").length, 1, "a new load asks again, once");
});
