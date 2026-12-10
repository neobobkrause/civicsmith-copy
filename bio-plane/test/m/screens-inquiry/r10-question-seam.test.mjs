/* screens-inquiry fix round 10 (T51), the seam (R-SEAM) of cause 30a (G6; the walk's E1a: an own reading resting on two cited parts was refused VERSION_AFFIRMATION_INCOMPLETE; K5056; DEC-32
 * clauses 2 and 4; K4426; K4990): over the REAL plane, a project, two documents the member uploaded and filed, a question she opened by "Open a question", both documents cited by the Document
 * page's own "Cite this", the question page's own answers ("No, my answer falls" for both passages) saved by its own act, and her own reading concluded: the partition the screen sent is
 * stored by the real `inquiry.ground` and `conclude` with `reading` and no `affirmed` is accepted. Nothing is scripted; the page forwards every op to the real door. */
import "../../sandbox.mjs";
import "./fixtures.mjs"; /* registers every owner's declarations before anything reads an op (R81) */
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Miniflare } from "miniflare";
/** @import { RequestInit } from "miniflare" */
import { OPS } from "../../../src/op-declarations/index.mjs";
import { CAPTURE_SCREEN } from "../../../src/screens-intake/capture.mjs";
import { boot, counted } from "../interface-shell/harness.mjs";
import { SCREENS, main, press, fill } from "./fixtures.mjs";
import { Element } from "../interface-shell/dom.mjs";
/** @import { Page, PageRequest } from "../interface-shell/harness.mjs" */

/* ---- reading what the door, the providers and the page answer ----
 * The door's answers are the plane's own (R2: what its own door answers its tests): read as unknown, member by member, as
 * the plain reads they replace read them. What a provider hands with no stated kind (screens-intake's `promoteDocument`,
 * the screens' fixtures' `main` and `actsIn`, the document stand-in's finders) is read as unknown and narrowed here; the
 * call stays listed until the provider states it. */
/** A value read by member. @typedef {{readonly [member: string]: unknown}} Members */
/** @param {unknown} v @returns {v is Members} */
const isMembers = (v) => v !== null && typeof v === "object";
/** `v.a.b`: a step from null or undefined throws a TypeError, as that read would; a step from a value that is no object
 *  reads undefined. @param {unknown} v @param {...string} path @returns {unknown} */
const at = (v, ...path) => {
  let here = v;
  for (const k of path) {
    if (here === null || here === undefined) throw new TypeError(`Cannot read properties of ${here} (reading '${k}')`);
    here = isMembers(here) ? here[k] : undefined;
  }
  return here;
};
/** @param {unknown} v @returns {v is unknown[]} */
const isList = (v) => Array.isArray(v);
/** An element of interface-shell's document stand-in; null or any other value throws a TypeError, as reading `member`
 *  of it did. @param {unknown} v @param {string} member @returns {Element} */
const must = (v, member) => {
  if (v instanceof Element) return v;
  throw new TypeError(`Cannot read properties of ${v} (reading '${member}')`);
};
/** The page's main region (`main(p)`, which states no kind), read as unknown; one that is not there throws, as reading
 *  `member` of it did. @param {Page} p @param {string} member @returns {Element} */
const mainOf = (p, member) => must(main(p), member);
/** The first element under `root` that `sel` finds, or null (the stand-in's finder states no kind for it).
 *  @param {Element} root @param {string} sel @returns {Element | null} */
const find = (root, sel) => {
  /** @type {unknown} */
  const found = root.querySelector(sel);
  return found === null ? null : must(found, sel);
};
/* A stand-in past a provider's stated kind, handed as it is: its kind left unstated until the provider takes what this
   file hands (ARCH, "A conversion leaves unstated what a provider cannot yet take"). */
/** @param v */
const unstated = (v) => v;
/** The element of `id` on the page, or null (the stand-in's finder states no kind for it).
 *  @param {Page} pg @param {string} id @returns {Element | null} */
const byId = (pg, id) => {
  /** @type {unknown} */
  const found = pg.doc.getElementById(id);
  return found === null ? null : must(found, id);
};

const SRC = fileURLToPath(new URL("../../../src/plane/index.mjs", import.meta.url));
const ADM = "adm-r10seam-0123456789abcdef", PASSWORD = "the founder's long password";
const mf = new Miniflare({
  modules: true, modulesRoot: "/", scriptPath: SRC, script: readFileSync(SRC, "utf8"),
  modulesRules: [{ type: "ESModule", include: ["**/*.mjs"] }],
  compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
  durableObjects: { STORE: { className: "Store", useSQLite: true } }, r2Buckets: ["CAPTURES", "PUBLISHED"],
  bindings: { ADMIN_TOKEN: ADM, MEMBER_TOKEN: "mem-r10seam-0123456789abcdef", PROBE_TOKEN: "prb-r10seam-0123456789abcdef", VERSION: "4.6.0", INSTANCE_NAME: "r10seam-town" },
});
after(() => mf.dispose());
const ORIGIN = "https://group.example";
/** @param {string} url @param {RequestInit<{}>} [init] */
const door = (url, init = {}) => mf.dispatchFetch(new URL(url, ORIGIN).href, init);
/** @param {number} ms @returns {Promise<void>} */
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
/** @typedef {{authorization: string}} Auth the founder's credential, as the header that carries it (`authorization`) */
/** @returns {Promise<Auth>} */
async function founder() {
  await (await door("/api/?op=claim", { method: "POST", body: JSON.stringify({ bootstrapToken: ADM, password: PASSWORD }) })).arrayBuffer();
  const signed = await (await door("/api/?op=login", { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ handle: "admin", password: PASSWORD, device: "own" }) })).json();
  assert.equal(at(signed, "ok"), true, JSON.stringify(signed).slice(0, 300));
  return { authorization: `Bearer ${at(signed, "result", "token")}` };
}
/** A request the screens' kit sends: its query and, for a POST, its body. @typedef {{query?: {[name: string]: string}, body?: unknown}} KitRequest */
/** @param {Auth} auth */
const screenCall = (auth) => ({ now: () => Date.now(), digest: async (/** @type {string} */ s) => createHash("sha256").update(s).digest("hex"),
  call: async (/** @type {string} */ op, /** @type {KitRequest} */ { query = {}, body } = {}) => (await (body === undefined ? door(`/api/?${new URLSearchParams(Object.fromEntries([["op", op], ...Object.entries(query)]))}`, { method: "GET", headers: { authorization: auth.authorization, "content-type": "application/json" } })
      : door(`/api/?${new URLSearchParams(Object.fromEntries([["op", op], ...Object.entries(query)]))}`, { method: "POST", headers: { authorization: auth.authorization, "content-type": "application/json" }, body: JSON.stringify(body) }))).json() });
/* `slow` names ops whose answer is held back that many ms (a loaded machine answers some reads later than others; the page must not lose the member's press to a late redraw) */
/* the harness's `settle` waits only for the calls of a world's counted door; these are real requests to Miniflare, which it does not see, so a page's late reads (themes, frozen
   editions, reminders, the queue, plans) can land after the test has ticked its radios and pressed, and the redraw takes the press with it. `quiet` waits for them (R-SEAM, K4966). */
let busy = 0, started = 0;
/** Ops whose answers are held back, each by its delay in ms. @typedef {{[op: string]: number}} Slow */
/** @param {Auth} auth @param {Slow} [slow] */
const rawForwarded = (auth, slow = {}) => Object.fromEntries(Object.keys(OPS).map((op) => [op, async (/** @type {PageRequest} */ req) => { busy++; started++; try { return await call(auth, slow, op, req); } finally { busy--; } }]));
/** every forwarding function is counted, so `settle()` waits on a late forwarded read (interface-shell K5242)
 *  @param {Auth} auth @param {Slow} [slow] */
const forwarded = (auth, slow) => Object.fromEntries(Object.entries(rawForwarded(auth, slow)).map(([op, f]) => [op, counted(f)]));
/** @param {Auth} auth @param {Slow} slow @param {string} op @param {PageRequest} req */
const call = async (auth, slow, op, req) => {
  const delay = slow[op];
  if (delay) await pause(delay);
  /** @type {unknown} the page's own body, of no kind the harness states */
  const body = req.body;
  const r = await (body === undefined ? door(`/api/?${new URLSearchParams(Object.fromEntries([...Object.entries(req.query), ["op", op]]))}`, { method: "GET", headers: { authorization: auth.authorization, "content-type": "application/json" } })
      : door(`/api/?${new URLSearchParams(Object.fromEntries([...Object.entries(req.query), ["op", op]]))}`, { method: "POST", headers: { authorization: auth.authorization, "content-type": "application/json" }, body: JSON.stringify(body) }));
  return { status: r.status, json: await r.json().catch(() => null) };
};
/** waits until no forwarded request is in flight and none has started for 400 ms: the page has drawn everything it reads */
/** @param {Page} p */
const quiet = async (p) => { for (let seen = -1; busy > 0 || seen !== started;) { seen = started; await p.settle(20); await pause(400); } };
/** @param {Auth} auth @param {Buffer} bytes @param {string} name @param {string} type @returns {Promise<unknown>} */
const upload = async (auth, bytes, name, type) => at(await (await door(`/api/?op=captureupload&statement=r10seam&name=${encodeURIComponent(name)}&type=${encodeURIComponent(type)}`, { method: "POST", headers: { authorization: auth.authorization }, body: bytes })).json(), "result");
/** @param {Page} p @param {() => boolean} done @param {number} [ms] */
const until = async (p, done, ms = 30000) => {
  const end = Date.now() + ms;
  for (;;) { await p.settle(20); if (done()) return true; if (Date.now() > end) return false; await pause(100); }
};
/** @param {unknown} el */
const text = (el) => String(el && at(el, "textContent") || "");
/** @param {{call(op: string, req?: KitRequest): Promise<unknown>}} cs the suite's own kit @param {string} title */
const makeProject = async (cs, title) => {
  const iso = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  const made = await cs.call("promote", { body: { base: null, snapKey: iso.replace(/[-:]/g, "") + "_00c0ffee", meta: { object_type: "project", title, current_state: "forming", created: iso, last_updated: iso },
    files: [{ path: "bundle.md", text: `---\nobject_type: project\ntitle: "${title}"\nobjective: "${title}"\ncurrent_state: forming\ncreated: "${iso}"\nlast_updated: "${iso}"\n---\n\n## Session Log\n\n### Session ${iso} | Formation | interactive\nTrigger: the seam test\nChanges: created.\n` }], register: [], visibility: "hidden" } });
  const id = (at(made, "result") && at(made, "result", "bundleId")) || at(made, "bundleId");
  assert.ok(id, "the project is made: " + JSON.stringify(made).slice(0, 300));
  return id;
};

/** @param {Slow} [slow] @param {string} [title] */
async function scenario(slow = {}, title = "Partition seam") {
  const auth = await founder();
  const cs = screenCall(auth);
  const project = await makeProject(cs, title);
  /* two documents the member uploaded, filed under the project by the Add screen's own promotion */
  /** @type {{id: unknown, sha: unknown}[]} */
  const docs = [];
  for (const [i, body] of ["The council minutes record that crews close each reported pothole within seven days of the report.",
    "The public works log states that the median repair time in the spring quarter was five days from the first report."].entries()) {
    const up = await upload(auth, Buffer.from(body + " (" + title + ".)"), `source-${i}.txt`, "text/plain");
    /** @type {unknown} screens-intake states no kind for the promotion's answer */
    const filed = await CAPTURE_SCREEN.parts.promoteDocument(cs, { doc: at(up, "document"), title: `Source ${i}`, locator: at(up, "document", "locator"), project });
    assert.equal(at(filed, "refused"), undefined, JSON.stringify(filed).slice(0, 300));
    docs.push({ id: at(filed, "bundleId"), sha: at(up, "capture", "sha256") });
  }
  /* the question: "Open a question" on the project page */
  const home = await boot({ screens: unstated(SCREENS), plane: forwarded(auth), path: "/app/project/" + project });
  await until(home, () => !!byId(home, "project-question"));
  fill(home, { "project-question": "Are reported potholes repaired within seven days?" });
  await press(home, "promote", { reason: "a question the seam asks" });
  assert.ok(await until(home, () => /^\/app\/question\//.test(home.location.pathname)), "the question is opened");
  const question = decodeURIComponent(String(home.location.pathname.split("/").pop()));
  /* each document's passage cited into it by the Document page's own "Cite this" */
  for (const d of docs) {
    const page = await boot({ screens: unstated(SCREENS), plane: forwarded(auth), path: "/app/document/" + d.id });
    assert.ok(await until(page, () => !!find(mainOf(page, "querySelector"), "[data-passage]") && !!byId(page, "document-cite-question")), "the passage is drawn");
    fill(page, { "document-cite-question": question });
    await page.settle();
    const cite = must(find(mainOf(page, "querySelector"), "[data-passage]"), "nextElementSibling").nextElementSibling;
    await press(page, "cite", { within: cite });
    assert.ok(await until(page, () => page.byOp("cite").length > 0), "cite is sent");
    assert.equal(/alert/.test(String(mainOf(page, "innerHTML").innerHTML).match(/role="alert"[^>]*>[^<]*/g)?.join("") || ""), false, "no refusal: " + (mainOf(page, "innerHTML").innerHTML.match(/role="alert"[^>]*>[^<]*/g) || []).join(" | "));
  }
  /* the question page: state b, both passages answered "No", saved */
  const q = await boot({ screens: unstated(SCREENS), plane: forwarded(auth, slow), path: "/app/question/" + question });
  assert.ok(await until(q, () => !!byId(q, "ask-0-0") && !!byId(q, "ask-1-0")), "each cited passage is asked what it carries");
  await quiet(q);
  for (const id of ["ask-0-0", "ask-1-0"]) { must(byId(q, id), "checked").checked = true; q.fire(must(byId(q, id), "fire"), "change"); }
  await press(q, "inquiryground", { reason: "each passage is needed" });
  assert.ok(await until(q, () => q.byOp("inquiryground").length > 0, 10000), "the answers are sent");
  const sent = q.byOp("inquiryground").at(-1);
  assert.deepEqual(at(sent, "body", "grounds"), [], "no ground is sent: both passages are necessary");
  /* the plane stored it: the question is no longer unanswered, and its partition holds no ground */
  const part = at(await (await door(`/api/?op=inquirypartition&id=${encodeURIComponent(question)}`, { headers: { authorization: auth.authorization } })).json(), "result");
  assert.equal(at(part, "ok"), true, JSON.stringify(part).slice(0, 300));
  assert.deepEqual(at(part, "groups"), [], "the stored partition holds no ground");
  /* her own reading, concluded: no affirmation is asked, the plane accepts it */
  const c = await boot({ screens: unstated(SCREENS), plane: forwarded(auth, slow), path: "/app/question/" + question });
  assert.ok(await until(c, () => !!byId(c, "question-conclude-own")), "the Concluding form is drawn");
  await quiet(c);
  fill(c, { "question-conclude-own": "Crews close reported potholes within a week.", "question-conclude-falsifier": "work orders showing repairs after seven days", "question-conclude-reason": "both sources agree" });
  await press(c, "conclude");
  assert.ok(await until(c, () => c.byOp("conclude").length > 0), "conclude is sent");
  const sentConclude = c.byOp("conclude").at(-1);
  assert.equal(at(sentConclude, "query", "affirmed"), undefined, "no affirmation is sent");
  assert.ok(!/VERSION_AFFIRMATION_INCOMPLETE/.test(String(mainOf(c, "innerHTML").innerHTML)), "no affirmation is asked for");
  /** @type {unknown} */
  let after = null;
  for (const end = Date.now() + 20000; Date.now() < end;) {
    await c.settle(20);
    after = at(await (await door(`/api/?op=basisversions&id=${encodeURIComponent(question)}&project=${encodeURIComponent(String(project))}`, { headers: { authorization: auth.authorization } })).json(), "result");
    if (after && at(after, "conclusion")) break;
    await pause(300);
  }
  assert.ok(after && at(after, "conclusion"), "the question is concluded on her own reading: " + JSON.stringify(after).slice(0, 400) + " | page: " + text(find(mainOf(c, "querySelector"), '[role="alert"]')).slice(0, 400));
}

test("R30a R23 R50 G6 (the real plane) two cited passages both answered 'No, my answer falls': the screen sends no ground, the plane stores it, and her own reading concludes with no affirmation", async () => {
  await scenario();
});

test("R30a R23 R50 G6 (the real plane, the page's later reads answered late) the member's answers are not lost to a late redraw: the same scenario with themes, frozen editions, reminders, the queue and plans held back 1.5 s", async () => {
  await scenario({ themeread: 1500, publishedfrozen: 1500, reevaluations: 1500, queue: 1500, plans: 1500 }, "Partition seam, answers held back");
});
