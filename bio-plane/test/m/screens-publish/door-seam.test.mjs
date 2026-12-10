/* screens-publish, T51 fix round 6 (G12c; R-SEAM): THE CEREMONY THROUGH THE REAL DOOR. The Worker the product deploys, its object and review under Miniflare; the
 * member's own acts make the project and its drafts (`casedraft`), and the page's reads (`casedrafts`, `reviewcopy` single and batch) go through the door to the real
 * review, not a scripted answer. */
import "../../sandbox.mjs";
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Miniflare } from "miniflare";
import { open, until } from "./fixtures.mjs";
/** @import { RequestInit, Response as MfResponse } from "miniflare" */
/** @import { PageRequest } from "../interface-shell/harness.mjs" */
/** @import { Element } from "../interface-shell/dom.mjs" */

/* ------------------------------------------------------------------ reading what the door answers
 *
 * The door's answers are this module's own (R2, case 6): read member by member, as the plain reads they replace read
 * them. */
/** A value read by member. @typedef {{readonly [member: string]: unknown}} Members */
/** @param {unknown} v @returns {v is Members} */
const isMembers = (v) => v !== null && typeof v === "object";
/** `v.a.b`: a step from null or undefined throws a TypeError, as that read would; a step from a value that is no object
 *  reads undefined. @param {unknown} v @param {...string} path @returns {unknown} */
const get = (v, ...path) => {
  let at = v;
  for (const k of path) {
    if (at === null || at === undefined) throw new TypeError(`Cannot read properties of ${at} (reading '${k}')`);
    at = isMembers(at) ? at[k] : undefined;
  }
  return at;
};
/** The query a call sends: `{ op, ...query }`, as the spread makes it, the op first and then each of the query's own
 *  members (one named `op` taking its value). @param {string} op @param {{readonly [name: string]: string}} query
 *  @returns {{[name: string]: string}} */
const withOp = (op, query) => {
  /** @type {{[name: string]: string}} */
  const out = { op };
  for (const [k, v] of Object.entries(query)) out[k] = v;
  return out;
};
/** A text the code below calls `what` on; anything else throws a TypeError, as calling it did.
 *  @param {unknown} v @param {string} what @returns {string} */
const text = (v, what) => {
  if (typeof v !== "string") throw new TypeError(`${what} is not a function`);
  return v;
};

const SRC = fileURLToPath(new URL("../../../src/plane/index.mjs", import.meta.url));
const ADM = "adm-r6door-0123456789abcdef", PASSWORD = "the founder's long password, round six", ORIGIN = "https://group.example";
const mf = new Miniflare({
  modules: true, modulesRoot: "/", scriptPath: SRC, script: readFileSync(SRC, "utf8"),
  modulesRules: [{ type: "ESModule", include: ["**/*.mjs"] }],
  compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
  durableObjects: { STORE: { className: "Store", useSQLite: true } }, r2Buckets: ["CAPTURES", "PUBLISHED"],
  bindings: { ADMIN_TOKEN: ADM, MEMBER_TOKEN: "mem-r6door-0123456789abcdef", PROBE_TOKEN: "prb-r6door-0123456789abcdef", VERSION: "4.7.6", INSTANCE_NAME: "r6door-town" },
});
after(() => mf.dispose());
/** @param {string} url @param {RequestInit<{}>} [init] @returns {Promise<MfResponse>} */
const plane = (url, init = {}) => mf.dispatchFetch(new URL(url, ORIGIN).href, init);
/** The founder's session, as a request's header. @typedef {{authorization: string}} Auth */
/** @type {Auth | null} */
let auth = null;
/** @returns {Promise<Auth>} */
async function founder() {
  if (auth) return auth;
  await (await plane("/api/?op=claim", { method: "POST", body: JSON.stringify({ bootstrapToken: ADM, password: PASSWORD }) })).arrayBuffer();
  const signed = await (await plane("/api/?op=login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ handle: "admin", password: PASSWORD, device: "own" }) })).json();
  assert.equal(get(signed, "ok"), true, JSON.stringify(signed).slice(0, 300));
  return (auth = { authorization: `Bearer ${get(signed, "result", "token")}` });
}
/** What a call sends with an op. @typedef {{query?: {[name: string]: string}, body?: unknown}} Ask */
/** What the door answered: its status and its JSON. @typedef {{status: number, json: unknown}} DoorAnswer */
/* each request a literal handed straight to the door, so no value of an open kind is handed into it (R6) */
/** @param {string} op @param {Ask} [ask] @returns {Promise<DoorAnswer>} */
const call = async (op, { query = {}, body } = {}) => {
  const address = `/api/?${new URLSearchParams(withOp(op, query))}`, headers = { ...(await founder()), "content-type": "application/json" };
  const res = body === undefined ? await plane(address, { method: "GET", headers })
                                 : await plane(address, { method: "POST", headers, body: JSON.stringify(body) });
  /** @type {unknown} */
  const json = await res.json();
  return { status: res.status, json };
};
/** @param {string} title @returns {Promise<unknown>} */
async function projectOf(title) {
  const iso = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  const made = await call("promote", { body: { base: null, snapKey: iso.replace(/[-:]/g, "") + "_00c0ffee", meta: { object_type: "project", title, current_state: "forming", created: iso, last_updated: iso },
    files: [{ path: "bundle.md", text: `---\nobject_type: project\ntitle: "${title}"\nobjective: "${title}"\ncurrent_state: forming\ncreated: "${iso}"\nlast_updated: "${iso}"\n---\n\n## Session Log\n\n### Session ${iso} | Formation | interactive\nTrigger: the founder opened it\n` }] } });
  const id = (get(made.json, "result") && get(made.json, "result", "bundleId")) || get(made.json, "bundleId");
  assert.ok(id, "the project is made: " + JSON.stringify(made.json).slice(0, 300));
  return id;
}

test("R73 C49 G12c (fix round 6, door seam) the ceremony of a project with four drafts asks the real door for the other three copies in one `reviewcopy` with `drafts`, and each draft is named by its own scope", async () => {
  const P = await projectOf("Door seam project");
  /** @type {unknown[]} */
  const ids = [];
  for (const scope of ["First scope", "Second scope", "Third scope", "Fourth scope"]) {
    const d = await call("casedraft", { body: { project: P, scope } });
    assert.equal(get(d.json, "ok"), true, JSON.stringify(d.json).slice(0, 300));
    ids.push(get(get(d.json, "result") || d.json, "draftId"));
  }
  assert.ok(ids.every(Boolean));
  /** @param {string} op */
  const through = (op) => async (/** @type {PageRequest} */ req) => {
    const r = req.body === undefined ? await call(op, { query: req.query || {} }) : await call(op, { query: req.query || {}, body: req.body });
    return r;
  };
  const p = await open(`/app/ceremony/${P}/${ids[3]}`, { plane: { casedrafts: through("casedrafts"), reviewcopy: through("reviewcopy"), image: through("image") } });
  await until(p, () => p.byOp("reviewcopy").length >= 2 && p.doc.getElementById("drafts-ceremony"));
  const reads = p.byOp("reviewcopy");
  assert.equal(reads.length, 2, "the draft shown, and one batch for the other three");
  const batch = reads.filter((r) => r.query.drafts);
  assert.equal(batch.length, 1);
  assert.deepEqual(text(get(batch[0], "query", "drafts"), "batch[0].query.drafts.split").split(",").sort(), ids.slice(0, 3).sort());
  /** @type {string[]} */
  const labels = p.doc.getElementById("drafts-ceremony").querySelectorAll("option").map((/** @type {Element} */ o) => o.textContent);
  for (const scope of ["First scope", "Second scope", "Third scope"]) assert.ok(labels.some((t) => t.includes(scope)), `${scope} named from the real copy`);
});
