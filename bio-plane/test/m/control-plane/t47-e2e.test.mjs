/* control-plane R81 (T47; N897 (1); amends R75): THE END-TO-END SUITE'S ADDITIONS. Over Miniflare and the real plane
   (`src/plane/index.mjs`, the Worker the product deploys), the founder claimed and signed in through the real `login`,
   the real served `/app` page (the nine screen modules and screens-wizards' guide) booted on interface-shell's document
   stand-in, every request it makes answered by the same plane: Home's projects with their question counts, a wizard
   started from one of Home's front doors, and the doorbell's page handing over a file with no credential, read back
   through the real ops. */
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
/** The session record the interface keeps (interface-shell R32), as `boot` takes it. @typedef {{t: string, e: number, d?: string, w?: string}} SessionRecord */

/** A value the plane's door answered, read as a record by member (the plane's own answer, read back by its own tests).
 * @param {unknown} v
 * @returns {{readonly [k: string]: unknown}}
 */
const rec = (v) => /** @type {{readonly [k: string]: unknown}} the plane's own JSON answer */ (v);
/** A list the plane's door answered (the plane's own answer, read back by its own tests).
 * @param {unknown} v
 * @returns {unknown[]}
 */
const listOf = (v) => /** @type {unknown[]} the plane's own JSON answer */ (v);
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
/** A value that is there to be written to, or the TypeError setting `what` of it threw before.
 * @template T
 * @param {T | null | undefined} v
 * @param {string} what
 * @returns {T}
 */
const mustFor = (v, what) => { if (v === null || v === undefined) throw new TypeError(`Cannot set properties of ${v} (setting '${what}')`); return v; };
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
/* What interface-shell hands over with no kind stated, each read here in one place, as the kind its owner names in words:
   what the page handed `fetch` for a request and the body the harness recorded of it (the page's own run-time values:
   of no kind yet, read member by member), and its document stand-in's finders' answers (dom.mjs: `querySelector` and
   `getElementById` answer an Element or null, `querySelectorAll` a list of Elements). */
/** @param {PageRequest} r @returns {unknown} */
const sentInit = (r) => r.init;
/** @param {PageRequest} r @returns {unknown} */
const sentBody = (r) => r.body;
/** @param {Element} root @param {string} sel @returns {Element | null} */
const find = (root, sel) => root.querySelector(sel);
/** @param {Element} root @param {string} sel @returns {Element[]} */
const findAll = (root, sel) => root.querySelectorAll(sel);
/** @param {Page} p @param {string} id @returns {Element | null} */
const byId = (p, id) => p.doc.getElementById(id);

const SRC = fileURLToPath(new URL("../../../src/plane/index.mjs", import.meta.url));
const ADM = "adm-e2e47-0123456789abcdef", PASSWORD = "the founder's long password, T47";
const ORIGIN = "https://group.example";
/** @param {number} ms @returns {Promise<void>} */
const later = (ms) => new Promise((r) => setTimeout(r, ms));

const mf = new Miniflare({
  modules: true, modulesRoot: "/", scriptPath: SRC, script: readFileSync(SRC, "utf8"),
  modulesRules: [{ type: "ESModule", include: ["**/*.mjs"] }],
  compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
  durableObjects: { STORE: { className: "Store", useSQLite: true } }, r2Buckets: ["CAPTURES", "PUBLISHED"],
  bindings: { ADMIN_TOKEN: ADM, MEMBER_TOKEN: "mem-e2e47-0123456789abcdef", PROBE_TOKEN: "prb-e2e47-0123456789abcdef",
              VERSION: "4.7.0", INSTANCE_NAME: "e2e-town-47" },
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
const real = Object.fromEntries(Object.keys(OPS).map((op) => [op, async (/** @type {PageRequest} */ req) => answerOf(await toPlane(req.url, sentInit(req)))]));
/** @param {string | Uint8Array} s @returns {string} */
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
/** @param {string} url @param {{method?: string, headers?: {[name: string]: string}, body?: string}} [init] @returns {Promise<unknown>} */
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
/* Runs the page until it has gone quiet: no new request for several rounds (the merged screens ask many reads, so a fixed
   number of rounds is a race); bounded. */
/** @param {Page} p @param {number} [rounds] not read: the page is run until it goes quiet */
async function run(p, rounds) {
  let last = -1, stable = 0;
  for (let i = 0; i < 600 && stable < 10; i++) {
    await p.settle(20); await later(10);
    stable = p.requests.length === last ? stable + 1 : 0; last = p.requests.length;
  }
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

/* A bundle's file as promote takes it: its text, bytes and digest. */
/** @param {string} path @param {string} t */
const file = (path, t) => ({ path, text: t, bytes: Buffer.byteLength(t), sha256: sha(t) });
const stamp = () => new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
let keys = 0;
/* a label no other file of this run carries: a count, in the form the clock's reading had (thirteen digits) */
let serials = 1700000000000;
const serial = () => ++serials;
/** @param {string} at */
const snapKey = (at) => `${at.replace(/[-:]/g, "")}_e2e47${String(++keys).padStart(3, "0")}`;

/** @param {string} id @param {string} title @returns {Promise<unknown>} the inquiry's id as the plane answered it */
async function promoteInquiry(id, title) {
  const at = stamp();
  const md = ["---", `id: ${id}`, "object_type: inquiry", "schema: inquiry@1", `title: ${JSON.stringify(title)}`,
    "current_state: open", "prior_state: null", `created: "${at}"`, `last_updated: "${at}"`, "surfaced_by: human",
    "references: []", "state_history: []", "---", "", "## Question", "", `${title}`, "", "## Session Log", ""].join("\n");
  const r = await asFounder("/api/?op=promote", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({
    bundleId: id, base: null, snapKey: snapKey(at),
    meta: { object_type: "inquiry", title, current_state: "open", prior_state: null, created: at, last_updated: at },
    files: [file("bundle.md", md)], register: [] }) });
  assert.equal(get(r, "ok") && maybe(get(r, "result"), "ok"), true, JSON.stringify(r).slice(0, 500));
  return get(r, "result", "bundleId") ?? id;
}
/** @param {string} title @param {unknown[]} cites @returns {Promise<unknown>} the project's id as the plane answered it */
async function promoteProject(title, cites) {
  const at = stamp();
  const md = ["---", "object_type: project", "schema: project@1", `title: ${JSON.stringify(title)}`, `objective: ${JSON.stringify(title)}`, "current_state: forming",
    "prior_state: null", `created: "${at}"`, `last_updated: "${at}"`,
    ...(cites.length ? ["references:", ...cites.flatMap((t) => ["  - rel: cites", `    target: ${t}`, "    status: confirmed", '    note: ""'])] : ["references: []"]),
    "state_history: []", "---", "", "## Objective", "", "Find out.", "", "## Session Log", ""].join("\n");
  const r = await asFounder("/api/?op=promote", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({
    base: null, snapKey: snapKey(at),
    meta: { object_type: "project", title, current_state: "forming", prior_state: null, created: at, last_updated: at },
    files: [file("bundle.md", md)], register: [] }) });
  assert.equal(get(r, "ok") && maybe(get(r, "result"), "ok"), true, JSON.stringify(r).slice(0, 500));
  return get(r, "result", "bundleId");
}

test("R81 end to end: Home draws the group's projects from the real `projectlist`, each with its question count from the roster row's own `question_count` (C14: no per-project `projectquestions` read), every read under the founder's session", async () => {
  await signIn();
  const year = new Date().getUTCFullYear();
  const q1 = await promoteInquiry(`INQ-${year}-4701-e2e-lights`, "Who turned off the street lights on Seminary Ave?");
  const q2 = await promoteInquiry(`INQ-${year}-4702-e2e-budget`, "What did the lighting budget pay for?");
  const busy = await promoteProject("The dark streets", [q1, q2]);
  const quiet = await promoteProject("The library hours", []);
  /* the plane's own answers, as the founder reads them: what Home must draw */
  const listed = await asFounder("/api/?op=projectlist");
  assert.equal(get(listed, "ok"), true, JSON.stringify(listed).slice(0, 400));
  const ids = listOf(get(listed, "result", "projects") || []).map((p) => get(p, "id"));
  assert.ok(ids.includes(busy) && ids.includes(quiet), JSON.stringify(listed).slice(0, 400));
  /* the project's id handed to the address as `encodeURIComponent` reads it: as text */
  const qs = await asFounder(`/api/?op=projectquestions&project=${encodeURIComponent(String(busy))}`);
  assert.deepEqual(listOf(get(qs, "result", "items") || []).map((x) => get(x, "inquiry")).sort(), [q1, q2].sort(), JSON.stringify(qs).slice(0, 400));

  const p = await appAt("/app");
  /* the counts come with the list: wait for the busy project's to be drawn (or the time to run out) */
  /* screens-daily R10, R21: a count is drawn in the row's meta, and never at zero, so wait for the busy project's */
  /* the wait is on the busy project's own row, the thing asserted below (not any "2 questions" on the page), bounded generously */
  /* a project is referenced more than once on Home (a "Last change" line names it too): its ROW is the reference whose
     container draws the stage ladder, which only a project row does (screens-daily R8) */
  /** @param {Element} a an element of the page (interface-shell's document stand-in) */
  const containerOf = (a) => a.closest(".cs-row") || must(a.parentElement, "parentElement").parentElement;
  /* an id is matched as `includes` and `encodeURIComponent` read it: as text */
  /** @param {unknown} id */
  const rowOf = (id) => findAll(must(main(p), "querySelectorAll"), "a").find((a) => ((a.getAttribute("href") || "").includes(encodeURIComponent(String(id))) || (a.getAttribute("href") || "").includes(String(id)))
    && find(must(containerOf(a), "querySelector"), '[data-ladder="stage"]'));
  /** @param {unknown} id */
  const rowTextOf = (id) => { const a = rowOf(id); return a ? text(containerOf(a)) : ""; };
  assert.ok(await until(p, () => /2 questions/.test(rowTextOf(busy)), 90000), "the busy project's count is drawn in its row: " + rowTextOf(busy)
    
    + " | requests: " + p.requests.length);
  answered(p, "projectlist");
  assert.equal(p.byOp("projectquestions").length, 0, "C14, P9: the count is the roster row's, no read is made for each listed project");
  const listedRows = answered(p, "projectlist");
  assert.equal(listedRows.length, 1, "the roster is read once for the load");
  const m = main(p);
  /** @param {unknown} id */
  const row = (id) => rowOf(id) ?? findAll(must(m, "querySelectorAll"), "a").find((a) => (a.getAttribute("href") || "").includes(encodeURIComponent(String(id))) || (a.getAttribute("href") || "").includes(String(id)));
  /** @type {[unknown, string][]} */
  const named = [[busy, "The dark streets"], [quiet, "The library hours"]];
  for (const [id, title] of named) {
    const a = row(id);
    assert.ok(a, `${id} is drawn as a reference`);
    assert.match(text(a), new RegExp(title));
  }
  /** @param {unknown} id */
  const rowText = (id) => { const r = must(row(id), "closest").closest(".cs-row") || must(must(row(id), "parentElement").parentElement, "parentElement").parentElement; return text(r); };
  assert.match(rowText(busy), /2 questions/, "the busy project's two questions");
  /* screens-daily R21 (DEC-219 (3)): no reading at zero, so the quiet project's row draws no count (and none says 'loading' or 'failed') */
  assert.doesNotMatch(rowText(quiet), /\bquestions?\b/i, "the quiet project's row draws no count at zero");
  assert.ok(findAll(must(m, "querySelectorAll"), '[data-ladder="stage"]').length >= 2, "each row draws its stage");
  /* control: the same read with no session sees no project (the projects are the session's) */
  const bare = await (await toPlane("/api/?op=projectlist")).json();
  assert.equal(JSON.stringify(bare).includes(String(busy)), false, JSON.stringify(bare).slice(0, 300));
});

test("R81 end to end: a wizard started from one of Home's front doors: the doors drawn from the real `startfrom`, the script read through the real `wizardread`, its start counted by the real `wizardprogress`, and the guide running in the dock on the step's own screen", async () => {
  await signIn();
  const SCRIPT = "WIZ-33b5887790b7561b"; // the Civicsmith library's "Check a claim", behind the problem, read and tip doors
  const offered = await asFounder("/api/?op=startfrom", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
  assert.equal(get(offered, "ok"), true, JSON.stringify(offered).slice(0, 300));
  const door = listOf(get(offered, "result", "doors") || []).find((d) => listOf(get(d, "scripts")).includes(SCRIPT));
  assert.ok(door, "a front door offers the script on a fresh instance: " + JSON.stringify(get(offered, "result", "doors")));
  const script = listOf(get(offered, "result", "scripts")).find((s) => get(s, "id") === SCRIPT);
  assert.ok(script && get(script, "version"), JSON.stringify(get(offered, "result", "scripts")).slice(0, 300));

  const p = await appAt("/app");
  await until(p, () => p.byOp("startfrom").length > 0 && find(must(main(p), "querySelector"), '[data-front="doors"] [data-door]'));
  answered(p, "startfrom");
  const m = main(p);
  const doors = find(must(m, "querySelector"), '[data-front="doors"]');
  assert.ok(doors, "Home draws its front doors");
  const at = find(doors, `[data-door="${get(door, "door")}"]`);
  assert.ok(at, `the ${get(door, "door")} door is drawn`);
  /* screens-daily R9, R40 (T50): a door is a button that starts directly, pressing it sends `startfrom` for it and opens its
     offer in place; the door's scripts are drawn in that offer, so the door is pressed first */
  const doorButton = findAll(at, 'button[data-act="startfrom"]').find((b) => !b.getAttribute("data-script"));
  assert.ok(doorButton, "the door is a control");
  await p.click(doorButton);
  await until(p, () => find(must(main(p), "querySelector"), `[data-door="${get(door, "door")}"][data-open="true"]`));
  const button = findAll(must(find(must(main(p), "querySelector"), `[data-door="${get(door, "door")}"]`), "querySelectorAll"), 'button[data-act="startfrom"]')
    .find((b) => b.getAttribute("data-script") === SCRIPT);
  assert.ok(button, "the open door's script is a control");
  /* control: before the press, no wizard runs and no script was read */
  assert.equal(p.byOp("wizardread").length, 0);
  assert.equal(find(p.root(), '[data-guide-state="running"]'), null, "no wizard runs before the press");
  const startfromBefore = p.byOp("startfrom").length;
  const startfromPosts = p.byOp("startfrom").filter((r) => r.method === "POST").length;

  await p.click(button);
  await until(p, () => find(p.root(), '[data-guide-state="running"]') && p.byOp("wizardprogress").length > 0);
  /* screens-daily R23: a script is started by the shell's `cs.wizard`; the press sends no act of its own. Home may read the
     doors again as it redraws (a GET), but no `startfrom` is ever a POST */
  assert.equal(p.byOp("startfrom").filter((r) => r.method === "POST").length, startfromPosts, "the script button sends no act of its own");
  assert.ok(startfromBefore >= 1);
  const [read] = answered(p, "wizardread");
  assert.equal(must(read, "query").query.script, SCRIPT);
  assert.equal(String(must(read, "query").query.version), String(get(script, "version")));
  const counted = answered(p, "wizardprogress");
  assert.ok(counted.some((r) => sentBody(r) && get(sentBody(r), "script") === SCRIPT && get(sentBody(r), "event") === "start"), JSON.stringify(counted.map((r) => sentBody(r))));
  assert.ok(counted.every((r) => r.method === "POST"));
  /* the plane answered the read and the count */
  /* the version handed to the address as `encodeURIComponent` reads it: as text */
  const readBack = await asFounder(`/api/?op=wizardread&script=${SCRIPT}&version=${encodeURIComponent(String(get(script, "version")))}`);
  assert.equal(get(readBack, "ok"), true, JSON.stringify(readBack).slice(0, 300));
  const steps = listOf(get(readBack, "result", "version", "steps"));
  assert.ok(steps.length > 0);
  const guide = find(p.root(), '[data-guide-state="running"]');
  assert.ok(guide, "the guide runs in the dock: " + text(p.root()).slice(0, 400));
  assert.ok(guide.closest('[data-panel="guide"]'), "drawn in the dock's guide panel");
  assert.match(text(guide), new RegExp(`1\\D+${steps.length}`), "step 1 of the script's steps");
  assert.match(p.location.pathname, new RegExp(`^/app/${get(steps[0], "screen") === "finder" ? "find" : get(steps[0], "screen")}`), "the step's screen is open");
  /* control: Stop sends nothing and the guide is gone */
  const n = p.requests.length;
  await p.click(find(guide, '[data-guide="stop"]'));
  await run(p, 5);
  assert.equal(find(p.root(), '[data-guide-state="running"]'), null);
  assert.equal(p.requests.slice(n).filter((r) => r.method === "POST").length, 0, "stopping sends nothing");
});

test("R81 end to end: the doorbell's page at `/app/doorbell`, booted with no session, hands a file and a note over through the real `knock` with no credential; the plane answers it received, and the founder reads it in the real inbox", async () => {
  await signIn();
  /* the page is served on the public frame's address with no credential read (control: none is sent) */
  const served = await mf.dispatchFetch(`${ORIGIN}/app/doorbell`);
  assert.equal(served.status, 200);
  assert.equal(served.headers.get("cache-control"), "no-store");
  const html = await served.text();
  /* every answer the knock is given, as the plane gave it */
  /** @type {unknown[]} */
  const knocks = [];
  const plane = { ...real, knock: async (/** @type {PageRequest} */ req) => { const a = await answerOf(await toPlane(req.url, sentInit(req))); knocks.push(a); return a; } };
  const p = await boot({ screens: APP_SCREENS, guide: GUIDE, html, session: null, path: "/app/doorbell", plane });
  await until(p, () => main(p) && find(must(main(p), "querySelector"), 'button[data-act="knock"]') && byId(p, "db-file")
    && /e2e-town-47/.test(text(main(p))));
  assert.equal(p.byOp("whoami").length, 0, "no session read on the public frame");
  assert.match(text(main(p)), /e2e-town-47/, "headed by the group's public name, read from the real plane");

  const bytes = new TextEncoder().encode("Inspection sheets for 2026, unique " + serial());
  const digest = sha(bytes);
  mustFor(byId(p, "db-file"), "files").files = [{ name: "sheets.pdf", size: bytes.length, type: "application/pdf",
    arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length) }];
  const NOTE = "The inspection sheets the city did not publish.";
  mustFor(byId(p, "db-note"), "value").value = NOTE;
  const b = find(must(main(p), "querySelector"), 'button[data-act="knock"]');
  await p.click(b);
  const slot = find(p.root(), `[data-slot="${must(b, "getAttribute").getAttribute("data-ai")}"]`);
  const yes = slot && find(slot, '[data-shell="confirm"]');
  if (yes) await p.click(yes);
  await until(p, () => knocks.length > 0 && find(must(main(p), "querySelector"), "[data-received]"));

  const sent = p.byOp("knock");
  assert.equal(sent.length, 1, "the knock was sent once");
  const [sentKnock] = sent;
  /* the knock the page sent (reading its method threw before where none was sent) */
  const k = must(sentKnock, "method");
  assert.equal(k.method, "POST");
  assert.equal(bearer(k), "", "the knock carries no Authorization header");
  assert.equal(JSON.stringify(k).includes(must(session, "t").t), false, "the founder's token is in no part of the knock");
  for (const r of p.requests) assert.equal(bearer(r), "", `${r.op}: no credential on the public frame`);
  assert.equal(get(sentBody(k), "contentB64"), Buffer.from(bytes).toString("base64"), "the file's bytes, whole");
  assert.equal(get(sentBody(k), "note"), NOTE);
  assert.equal(knocks.length, 1);
  assert.equal(get(knocks[0], "status"), 200, JSON.stringify(knocks[0]).slice(0, 400));
  assert.equal(get(knocks[0], "json", "ok"), true, JSON.stringify(knocks[0]).slice(0, 400));
  assert.notEqual(maybe(get(knocks[0], "json", "result"), "ok"), false, JSON.stringify(knocks[0]).slice(0, 400));
  assert.ok(find(must(main(p), "querySelector"), "[data-received]"), "the page says it was received");

  /* read back through the plane, as the founder: the inbox holds it, its digest the file's and its note the knocker's */
  const inbox = await asFounder("/api/?op=inbox");
  assert.equal(get(inbox, "ok"), true, JSON.stringify(inbox).slice(0, 400));
  const rows = listOf(get(inbox, "result", "inbox") || []);
  const row = rows.find((r) => get(r, "sha256") === digest);
  assert.ok(row, "the knock is in the inbox: " + JSON.stringify(rows).slice(0, 400));
  assert.equal(get(row, "note"), NOTE);
  assert.equal(get(row, "bytes"), bytes.length);
  /* control: the inbox is not read without a session */
  const bare = await (await toPlane("/api/?op=inbox")).json();
  assert.equal(JSON.stringify(bare).includes(digest), false, JSON.stringify(bare).slice(0, 300));
});
