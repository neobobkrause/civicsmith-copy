/* control-plane R118 (fix round 3, C14, P2.2; K4363; project-roster R42, review R43): THE DOOR HANDS `review.sharedDraftsByProject` TO
   `project-roster.projectList` AS ITS `sharedDraftsOf`, so `op=projectlist`'s rows answer `shared_drafts`. Part one drives the door's
   map over doubles of the two owners (what is handed, and how often); part two, over Miniflare and the real plane, is R118's own test:
   a project with a draft shared for review answers `shared_drafts.count: 1` on `op=projectlist` (control: one with none answers
   `{count: 0, newest: null}`). The plane hands the door's map the getter `of.projectRoster`. Negative controls throughout (K874). */
import "../../sandbox.mjs";
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Miniflare } from "miniflare";
import { ownerOps as controlPlaneOwnerOps } from "../../../src/store-assembly/owner-ops.mjs";
/** @import { Auth, KitInit } from "./r8-kit.mjs" */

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
/** Text the plane's door answered, handed where text is taken (the plane's own answer, read back by its own tests).
 * @param {unknown} v
 * @returns {string}
 */
const textOf = (v) => /** @type {string} the plane's own JSON answer */ (v);
/** A member of an answer by its path, read as `v.a.b` reads it (a member of a missing value throws as it did).
 * @param {unknown} v
 * @param {...string} path
 * @returns {unknown}
 */
const get = (v, ...path) => path.reduce((o, k) => rec(o)[k], v);
/** A member of an answer read as `v?.k` reads it: undefined when the value is null or undefined.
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
/* A stand-in past a provider's stated kind, handed as it is: its kind left unstated until the provider takes what this
   file hands (ARCH, "A conversion leaves unstated what a provider cannot yet take"). */
/** @param v */
const unstated = (v) => v;

/**
 * What the doubles below are asked: the page the door's map asks the roster for, and the reader of shared drafts it hands it.
 * @typedef {{projectIds: string[], viewer: unknown}} SharedAsked
 * @typedef {{viewer: string | null, limit: string | null, after: string | null, sharedDraftsOf: (asked: SharedAsked) => unknown}} ListAsked
 */

test("R118 (the door's map): `projectlist` is project-roster's `projectList` over the stamped viewer and the request's `limit` and `after`, handed review's `sharedDraftsByProject` as `sharedDraftsOf`; the roster calls it with the page's projects and the viewer and its answer is what the roster reads; the arm exists once the plane hands the getter (negative control: without it the roster's own `projectlist` arm is left in place)", () => {
  /** @type {ListAsked[]} */
  const listed = [];
  /** @type {SharedAsked[]} */
  const shared = [];
  /* doubles of the two owners, each with the one member this map asks of it: handed past store-services' stated getters (every owner, whole) */
  const of = {
    projectRoster: () => ({ projectList: /** @param {ListAsked} a */ (a) => { listed.push(a); return { ok: true, projects: a.sharedDraftsOf({ projectIds: ["P1", "P2"], viewer: a.viewer }) }; } }),
    review: () => ({ sharedDraftsByProject: /** @param {SharedAsked} a */ (a) => { shared.push(a); return { P1: { count: 1, newest: "2026-10-21T00:00:00Z" }, P2: { count: 0, newest: null } }; } }),
  };
  const url = new URL("http://do/projectlist?viewer=member%3Aann&limit=5&after=P0&by=forged");
  const got = must(controlPlaneOwnerOps(unstated(of), url, null).projectlist, "projectlist")();
  assert.deepEqual(must(got, "projects").projects, { P1: { count: 1, newest: "2026-10-21T00:00:00Z" }, P2: { count: 0, newest: null } });
  assert.deepEqual([must(listed[0], "viewer").viewer, must(listed[0], "limit").limit, must(listed[0], "after").after], ["member:ann", "5", "P0"]);
  assert.deepEqual(Object.keys(must(listed[0], "keys")).sort(), ["after", "limit", "sharedDraftsOf", "viewer"], "nothing else of the request crosses");
  assert.deepEqual(shared, [{ projectIds: ["P1", "P2"], viewer: "member:ann" }], "review is asked once, for the page's projects, as the viewer");
  assert.equal("projectlist" in controlPlaneOwnerOps(unstated({ review: of.review }), url, null), false);
});

/* ---- part two: the real plane ---- */
const SRC = fileURLToPath(new URL("../../../src/plane/index.mjs", import.meta.url));
const ADM = "adm-r118-0123456789abcdef", PASSWORD = "the founder's long password";
const mf = new Miniflare({
  modules: true, modulesRoot: "/", scriptPath: SRC, script: readFileSync(SRC, "utf8"),
  modulesRules: [{ type: "ESModule", include: ["**/*.mjs"] }],
  compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
  durableObjects: { STORE: { className: "Store", useSQLite: true } }, r2Buckets: ["CAPTURES", "PUBLISHED"],
  bindings: { ADMIN_TOKEN: ADM, MEMBER_TOKEN: "mem-r118-0123456789abcdef", PROBE_TOKEN: "prb-r118-0123456789abcdef",
              VERSION: "4.6.0", INSTANCE_NAME: "r118-town" },
});
after(() => mf.dispose());
const ORIGIN = "https://group.example";
/** @param {string} url @param {KitInit} [init] */
const plane = (url, init = {}) => init.body === undefined
  ? mf.dispatchFetch(new URL(url, ORIGIN).href, { method: init.method, headers: init.headers })
  : mf.dispatchFetch(new URL(url, ORIGIN).href, { method: init.method, headers: init.headers, body: init.body });
/** @param {string} s */
const sha = (s) => createHash("sha256").update(s).digest("hex");
/** @param {string} path @param {string} t */
const file = (path, t) => ({ path, text: t, bytes: Buffer.byteLength(t), sha256: sha(t) });
let keys = 0;
/** A row of `projectlist`'s answer as an entry: its id (as a key is written) and its `shared_drafts`.
 * @param {unknown} p
 * @returns {[string, unknown]}
 */
const rowOf = (p) => [String(get(p, "id")), get(p, "shared_drafts")];

test("R118 (through the door, the real plane): `op=projectlist` answers each project's `shared_drafts`: a project with a draft shared for review answers `count: 1` with the instant it was shared, a project with none answers `{count: 0, newest: null}`, and a grant revoked is no longer counted", async () => {
  const claimed = await plane("/api/?op=claim", { method: "POST", body: JSON.stringify({ bootstrapToken: ADM, password: PASSWORD }) });
  await claimed.arrayBuffer();
  const signed = await (await plane("/api/?op=login", { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ handle: "admin", password: PASSWORD, device: "own" }) })).json();
  assert.equal(get(signed, "ok"), true, JSON.stringify(signed).slice(0, 300));
  /** @type {Auth} */
  const auth = { authorization: `Bearer ${get(signed, "result", "token")}`, "content-type": "application/json" };
  /** @param {string} url @param {unknown} [body] @returns {Promise<unknown>} */
  const asFounder = async (url, body) => (await plane(url, body === undefined ? { method: "GET", headers: auth }
    : { method: "POST", headers: auth, body: JSON.stringify(body) })).json();
  /** @param {string} title @returns {Promise<unknown>} the project's id */
  const project = async (title) => {
    const at = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
    const md = ["---", "object_type: project", "schema: project@1", `title: ${JSON.stringify(title)}`, `objective: ${JSON.stringify(title)}`, "current_state: forming",
      "prior_state: null", `created: "${at}"`, `last_updated: "${at}"`, "references: []", "state_history: []", "---", "", "## Objective", "", "Find out.", "", "## Session Log", ""].join("\n");
    const r = await asFounder("/api/?op=promote", { base: null, snapKey: `${at.replace(/[-:]/g, "")}_r118${String(++keys).padStart(3, "0")}`,
      meta: { object_type: "project", title, current_state: "forming", prior_state: null, created: at, last_updated: at },
      files: [file("bundle.md", md)], register: [] });
    assert.equal(get(r, "ok") && maybe(get(r, "result"), "ok"), true, JSON.stringify(r).slice(0, 400));
    return get(r, "result", "bundleId");
  };
  const shared = await project("Street lights, shared");
  const quiet = await project("Street lights, quiet");
  const rowsOf = async () => Object.fromEntries(listOf(get(await asFounder("/api/?op=projectlist"), "result", "projects") || []).map(rowOf));
  assert.deepEqual(await rowsOf(), { [String(shared)]: { count: 0, newest: null }, [String(quiet)]: { count: 0, newest: null } }, "before any draft is shared");
  const draft = await asFounder("/api/?op=casedraft", { project: shared, scope: "the lights" });
  assert.equal(maybe(get(draft, "result"), "ok"), true, JSON.stringify(draft).slice(0, 400));
  assert.deepEqual(await rowsOf(), { [String(shared)]: { count: 0, newest: null }, [String(quiet)]: { count: 0, newest: null } }, "a draft not shared is not counted");
  const granted = await asFounder("/api/?op=reviewgrant", { draft: get(draft, "result", "draftId") ?? get(draft, "result", "draft_id") ?? get(draft, "result", "draft"), recipient: "A neighbour" });
  assert.equal(maybe(get(granted, "result"), "ok"), true, JSON.stringify(granted).slice(0, 400));
  const rows = await rowsOf();
  assert.equal(get(rows[String(shared)], "count"), 1, JSON.stringify(rows));
  assert.match(textOf(get(rows[String(shared)], "newest")), /^\d{4}-\d\d-\d\dT/, "the instant it was shared");
  assert.deepEqual(rows[String(quiet)], { count: 0, newest: null }, "a project with none");
  const revoked = await asFounder("/api/?op=reviewrevoke", { grant: get(granted, "result", "grantId") ?? get(granted, "result", "grant_id") ?? get(granted, "result", "grant") });
  assert.equal(maybe(get(revoked, "result"), "ok"), true, JSON.stringify(revoked).slice(0, 400));
  assert.deepEqual((await rowsOf())[String(shared)], { count: 0, newest: null }, "a grant revoked is not counted");
});
