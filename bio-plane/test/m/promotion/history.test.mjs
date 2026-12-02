/* The record-reading checks promotion took from the catalogue (K64), through the gate: R30 (C-20.1 and C-17.2 walk
 * write order, record-core's `seq`) and R32 (C-4.2, an undeclared edge corroborated only by the record's own
 * history). Each image is built the way record-core serves one: live files, `_history/<name>_<key>.<ext>`
 * pre-images, `_history/promotion_<key>.json` records and `_history/manifest.json`. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { runGate, recordChecks } from "../../../src/promotion/index.mjs";
import { checkBundle } from "../../../src/record-grammar/index.mjs";
import { STATE_MOVE_FENCED_SINCE } from "../../../src/promotion/history.mjs";
/** @import { RecordFinding } from '../../../src/promotion/record-checks.mjs' */

/** An image as these tests build it: path → stored text; `bundle.md` null in an image built from no promotion.
 *  @typedef {Record<string, string | null>} Img */
/**
 * One promotion, in write order.
 * @typedef {Object} Promo
 * @property {string} key
 * @property {string} text
 * @property {string} [writer]
 * @property {string | undefined} [operation]
 * @property {string[]} [files]
 * @property {string} [created]
 */
/**
 * A manifest entry as record-core's R16 lists it.
 * @typedef {Object} ManifestEntry
 * @property {string} key
 * @property {string} kind
 * @property {string} base
 * @property {string} created
 * @property {string[]} files
 * @property {number} [seq]
 * @property {string} [writer]
 * @property {string | undefined} [operation]
 */

const ID = "INFO-2026-0001-report";
/** @param {string | Uint8Array} s @returns {string} */
const sha = (s) => createHash("sha256").update(s).digest("hex");
const EMPTY = sha("");
/** @param {Img} [over] @returns {string} */
const md = (over = {}) => {
  /** @type {Img} */
  const f = { id: ID, object_type: "information", schema: "information@1", title: '"A report"', current_state: "collected",
    prior_state: "null", created: '"2026-07-01T00:00:00Z"', last_updated: '"2026-07-01T00:00:00Z"', state_history: "[]" };
  for (const [k, v] of Object.entries(over)) f[k] = v;
  return ["---", ...Object.entries(f).map(([k, v]) => `${k}: ${v}`), "---", "", "## Summary", "", "text", "", "## Session Log", ""].join("\n");
};
/* An image from promotions in WRITE order; each `{key, text, writer?, operation?, files?, created?}`. `seq` omitted
   when `noSeq`. The manifest lists entries by key, as record-core's R16 does. */
/** @param {Promo[]} promos @param {{noSeq?: boolean, extra?: Img}} [opts] @returns {Img} */
function image(promos, { noSeq = false, extra = {} } = {}) {
  /** @type {Img} */
  const img = {};
  /** @type {ManifestEntry[]} */
  const entries = [];
  /** @type {string | null} */
  let prev = null;
  promos.forEach((p, i) => {
    if (prev !== null) img[`_history/bundle_${p.key}.md`] = prev;       // the pre-image this promotion took
    const files = p.files || ["bundle.md"];
    img[`_history/promotion_${p.key}.json`] = JSON.stringify({ base: prev === null ? EMPTY : sha(prev),
      files: files.map((n) => ({ name: n, sha256: n === "bundle.md" ? sha(p.text) : sha(n) })),
      ...(p.writer ? { writer: p.writer, operation: p.operation } : {}) });
    /** @type {ManifestEntry} */
    const e = { key: p.key, kind: "promotion", base: prev === null ? EMPTY : sha(prev), created: p.created || "2026-07-01T00:00:00Z",
                files };
    if (!noSeq) e.seq = i + 1;
    if (p.writer) { e.writer = p.writer; e.operation = p.operation; }
    entries.push(e);
    prev = p.text;
  });
  entries.sort((a, b) => (a.key < b.key ? -1 : 1));
  img["_history/manifest.json"] = JSON.stringify({ entries });
  img["bundle.md"] = prev;
  return { ...img, ...extra };
}
/** @param {Img} img */
const gate = async (img) => (await runGate({ bundleId: ID, image: img, knownIds: new Set([ID]), hasCapture: async () => ({ present: true }),
  registers: [] }));
/** The image's files held as text, in its order (an image built from no promotion holds `bundle.md` null).
 *  @param {Img} img @returns {Map<string, string>} */
const textFiles = (img) => {
  /** @type {Map<string, string>} */
  const out = new Map([]);
  for (const [path, v] of Object.entries(img)) if (typeof v === "string") out.set(path, v);
  return out;
};
/** @param {Img} img @returns {Promise<RecordFinding[]>} */
const all = async (img) => recordChecks({ folderName: ID, files: textFiles(img),
  sha256: async (v) => sha(v) });
/** @param {RecordFinding[]} list @param {string} check @returns {RecordFinding[]} */
const of = (list, check) => list.filter((f) => f.check === check);

test("R30: C-20.1 walks write order (seq): a mechanical promotion written last is judged against live, whatever its key", async () => {
  /* Write order: a member's creation (key "z1"), then a mechanical sweep (key "a1") that changed the title. */
  const promos = [{ key: "z1", text: md() }, { key: "a1", text: md({ title: '"Retitled"' }), writer: "mechanical", operation: "sweep" }];
  const byWrite = of(await all(image(promos)), "C-20.1");
  assert.deepEqual(byWrite.map((f) => f.severity), ["error"]);
  const w1 = byWrite[0];
  if (!w1) assert.fail("expected one C-20.1 finding");
  assert.match(w1.message, /mechanical 'sweep' promotion 'a1' changed frontmatter 'title'/);
  /* The same image without seq is walked by key, which here cannot see the change, and says it walked by key. */
  const byKey = of(await all(image(promos, { noSeq: true })), "C-20.1");
  assert.deepEqual(byKey.map((f) => f.severity), ["info"]);
  const k1 = byKey[0];
  if (!k1) assert.fail("expected one C-20.1 finding");
  assert.match(k1.message, /carries no write order/);
  /* Inside the envelope: nothing. And the gate runs it (the catalogue no longer does). */
  const inside = [{ key: "z1", text: md() }, { key: "a1", text: md({ last_updated: '"2026-07-02T00:00:00Z"' }), writer: "mechanical", operation: "member-attest" }];
  assert.deepEqual(of(await all(image(inside)), "C-20.1"), []);
  const g = await gate(image(promos));
  assert.equal(g.findings.filter((f) => f.check === "C-20.1").length, 1);
  const cat = await checkBundle({ folderName: ID, files: textFiles(image(promos)), sha256: async (v) => sha(v),
    resolveTarget: () => true });
  assert.deepEqual(cat.findings.filter((f) => f.check === "C-20.1"), []);
});

test("R30: C-17.2 classifies a pending package's divergence along write order (seq), never key order", async () => {
  /* Write order: A (key "z1") then B (key "a1") touching data/b.json; a package based on what A wrote, touching
     data/c.json, is disjoint from everything written after its base. */
  const A = md(), B = md({ last_updated: '"2026-07-02T00:00:00Z"' });
  const promos = [{ key: "z1", text: A }, { key: "a1", text: B, files: ["bundle.md", "data/b.json"] }];
  const pending = JSON.stringify({ target: ID, base: sha(A), files: [{ name: "data/c.json", sha256: sha("c") }],
    created: "2026-07-03T00:00:00Z", author: "member:a", skill_version: "x" });
  /** @type {Img} */
  const extra = { "PENDING_PROMOTION.json": pending, "data/c.json.pending": "c" };
  const w = of(await all(image(promos, { extra })), "C-17.2");
  assert.deepEqual(w.map((f) => f.severity), ["info"]);
  const w0 = w[0];
  if (!w0) assert.fail("expected one C-17.2 finding");
  assert.match(w0.message, /disjoint-auto: base found in history at (before a1|after z1); intervening promotion\(s\) \[a1\]/);
  const k = of(await all(image(promos, { extra, noSeq: true })), "C-17.2");
  assert.deepEqual(k.map((f) => f.severity).sort(), ["info", "warn"]);
  assert.ok(k.some((f) => /carries no write order/.test(f.message)));
  /* Overlapping files are adjudicated in either order. */
  /** @type {Img} */
  const overlap = { ...extra };
  overlap["PENDING_PROMOTION.json"] = pending.replace("data/c.json", "data/b.json");
  const o0 = of(await all(image(promos, { extra: overlap })), "C-17.2")[0];
  if (!o0) assert.fail("expected a C-17.2 finding");
  assert.match(o0.message, /adjudicated: overlapping substantive divergence on \{data\/b\.json\}/);
  /* A package based on live is not a divergence. */
  /** @type {Img} */
  const onLive = { ...extra };
  onLive["PENDING_PROMOTION.json"] = pending.replace(sha(A), sha(B));
  assert.deepEqual(of(await all(image(promos, { extra: onLive })), "C-17.2"), []);
});

test("R32: an undeclared edge in the document's own state_history is an error, read as made under earlier rules only where the record holds the same move at or before the fence", async () => {
  const fence = STATE_MOVE_FENCED_SINCE["*"];
  /** @param {string} ts */
  const hist = (ts) => `\n  - timestamp: "${ts}"\n    from_state: verified\n    to_state: collected\n    blurb: "back"\n    author: member:a`;
  const verified = md({ current_state: "verified", prior_state: "collected" });
  /** @param {string} ts */
  const back = (ts) => md({ current_state: "collected", prior_state: "verified", state_history: hist(ts) });
  /** @param {Img} img */
  const c42 = async (img) => of(await all(img), "C-4.2").map(/** @returns {[string, string]} */ (f) => [f.severity, f.message]);
  /* No record of the move: an error, however early the entry's own timestamp. */
  /** @type {Img} */
  const alone = { "bundle.md": back("2020-01-01T00:00:00Z") };
  assert.deepEqual((await c42(alone)).map((x) => x[0]), ["error"]);
  /* The record holds the same move, dated before the fence: stated, as info, naming the promotion. */
  const before = image([{ key: "k1", text: verified }, { key: "k2", text: back("2026-07-02T00:00:00Z"), created: "2026-07-02T00:00:00Z" }]);
  const got = await c42(before);
  assert.deepEqual(got.map((x) => x[0]), ["info"]);
  const g0 = got[0];
  if (!g0) assert.fail("expected one C-4.2 finding");
  assert.match(g0[1], /made by a path the current rules do not allow .*\(promotion k2\)/);
  /* On the fence's own day is at the fence: still earlier rules. After it: an error. */
  const onFence = image([{ key: "k1", text: verified }, { key: "k2", text: back(`${fence}T09:00:00Z`), created: `${fence}T09:00:00Z` }]);
  assert.deepEqual((await c42(onFence)).map((x) => x[0]), ["info"]);
  const after = image([{ key: "k1", text: verified }, { key: "k2", text: back("2099-01-01T00:00:00Z"), created: "2099-01-01T00:00:00Z" }]);
  assert.deepEqual((await c42(after)).map((x) => x[0]), ["error"]);
  /* A chain that does not join corroborates nothing. */
  /** The manifest this test's own `image` wrote, read back. */
  const broken = /** @type {{entries: ManifestEntry[]}} */ (JSON.parse(String(before["_history/manifest.json"])));
  const k2 = broken.entries.find((e) => e.key === "k2");
  if (!k2) assert.fail("expected k2 in the manifest");
  k2.base = "0".repeat(64);
  /** @type {Img} */
  const relinked = { ...before };
  relinked["_history/manifest.json"] = JSON.stringify(broken);
  assert.deepEqual((await c42(relinked)).map((x) => x[0]), ["error"]);
  /* One recorded move corroborates one entry. */
  const twice = md({ current_state: "collected", prior_state: "verified",
    state_history: hist("2026-07-02T00:00:00Z") + hist("2026-07-02T00:00:01Z") });
  const once = await c42(image([{ key: "k1", text: verified }, { key: "k2", text: twice, created: "2026-07-02T00:00:00Z" }]));
  const edges = once.filter((x) => /is not a legal information edge/.test(x[1]));
  assert.deepEqual(edges.map((x) => x[0]).sort(), ["error", "info"]);
  /* The document's history agreeing with where it stands, and the rest of C-4.2's arms. */
  assert.deepEqual(await c42({ "bundle.md": md() }), []);
  assert.ok((await c42({ "bundle.md": md({ prior_state: "verified" }) })).some((x) => /state_history is empty/.test(x[1])));
  assert.ok((await c42({ "bundle.md": md({ current_state: "verified", prior_state: "collected",
    state_history: `\n  - timestamp: "2026-07-02T00:00:00Z"\n    from_state: collected\n    to_state: verified` }) }))
    .some((x) => /missing 'blurb'/.test(x[1])));
  /* The gate runs it; the catalogue no longer does. */
  assert.ok((await gate(alone)).findings.some((f) => f.check === "C-4.2"));
  const cat = await checkBundle({ folderName: ID, files: textFiles(alone), sha256: async (v) => sha(v), resolveTarget: () => true });
  assert.deepEqual(cat.findings.filter((f) => f.check === "C-4.2"), []);
});

test("R32, R56: the project fence (N456) — the hand-written moves recorded before 2026-10-01 read as made under earlier rules; after it they are errors", async () => {
  assert.equal(STATE_MOVE_FENCED_SINCE.project, "2026-10-01");
  assert.ok(STATE_MOVE_FENCED_SINCE.project > STATE_MOVE_FENCED_SINCE["*"], "projects' fence moved with R56, every other type's did not");
  const PID = "PROJ-2026-0001-sewer";
  /** @param {string} state @param {string} prior @param {string} hist */
  const pmd = (state, prior, hist) => ["---", `id: ${PID}`, "object_type: project", "schema: project@1", 'title: "Sewer Fund"',
    `current_state: ${state}`, `prior_state: ${prior}`, 'created: "2026-07-01T00:00:00Z"', 'last_updated: "2026-07-01T00:00:00Z"',
    `state_history:${hist}`, "---", "", "## Session Log", ""].join("\n");
  /** @param {string} ts @param {string} from @param {string} to */
  const entry = (ts, from, to) => `\n  - timestamp: "${ts}"\n    from_state: ${from}\n    to_state: ${to}\n    blurb: "moved"\n    author: member:a`;
  /* Each move the table no longer carries (record-grammar R35, K904): forming -> investigating, investigating -> matured,
     closed -> investigating; each a chain of two promotions whose second wrote it. */
  /** @type {[string, string][]} */
  const moves = [["forming", "investigating"], ["investigating", "matured"], ["closed", "investigating"]];
  for (const [from, to] of moves) {
    /** @param {string} date */
    const c42 = async (date) => {
      const before = pmd(from, "null", " []");
      const after = pmd(to, from, entry(date, from, to));
      const img = image([{ key: "k1", text: before }, { key: "k2", text: after, created: date }]);
      return (await recordChecks({ folderName: PID, files: textFiles(img), sha256: async (v) => sha(v) }))
        .filter((f) => f.check === "C-4.2").map(/** @returns {[string, string]} */ (f) => [f.severity, f.message]);
    };
    const earlier = await c42("2026-09-30T12:00:00Z");
    assert.deepEqual(earlier.map((x) => x[0]), ["info"], `${from} -> ${to}`);
    const e0 = earlier[0];
    if (!e0) assert.fail(`${from} -> ${to}: expected one C-4.2 finding`);
    assert.match(e0[1], new RegExp(`transition ${from} -> ${to} is not a legal project edge: made by a path the current rules do not allow \\(at or before 2026-10-01\\)`));
    assert.deepEqual((await c42("2026-10-01T09:00:00Z")).map((x) => x[0]), ["info"], "the fence's own day is at the fence");
    assert.deepEqual((await c42("2026-10-02T00:00:00Z")).map((x) => x[0]), ["error"], `${from} -> ${to} after the fence`);
  }
  /* The declared project moves are not asked: to closed, and closed -> forming. */
  /** @type {[string, string][]} */
  const declared = [["forming", "closed"], ["investigating", "closed"], ["closed", "forming"]];
  for (const [from, to] of declared) {
    const img = image([{ key: "k1", text: pmd(from, "null", " []") },
                       { key: "k2", text: pmd(to, from, entry("2026-10-02T00:00:00Z", from, to)), created: "2026-10-02T00:00:00Z" }]);
    const got = (await recordChecks({ folderName: PID, files: textFiles(img), sha256: async (v) => sha(v) }))
      .filter((f) => f.check === "C-4.2");
    assert.deepEqual(got, [], `${from} -> ${to}`);
  }
});

test("R30, R32: the audit runs the moved checks too — promotion registers them once with record-core's audit (its R59), with the caller's release registry from its context (R59's second argument)", async () => {
  const { makePromotion } = await import("./fixtures.mjs");
  const { record } = makePromotion();
  assert.deepEqual(record.auditChecks.map((c) => c.module), ["promotion"]);
  const [{ check }] = record.auditChecks;
  const promos = [{ key: "z1", text: md() }, { key: "a1", text: md({ title: '"Retitled"' }), writer: "mechanical", operation: "sweep" }];
  for (const img of [image(promos), { "bundle.md": md({ prior_state: "verified" }) }]) {
    const files = textFiles(img);
    const got = await check({ folderName: ID, bundleId: ID, raw: img, files, elidedPaths: new Set(), sha256: async (/** @type {string | Uint8Array} */ v) => sha(v),
                              resolveTarget: () => true }, {});
    assert.deepEqual(got, await all(img));
    assert.ok(got.some((f) => f.severity === "error"));
  }
  /* The context's release registry reaches C-18.8: an unreadable one is an error the audit reports. */
  const md2 = md({ schema: "information@2" });
  const input = { folderName: ID, files: new Map([["bundle.md", md2]]), sha256: async (/** @type {string | Uint8Array} */ v) => sha(v) };
  const got = await check(input, { releaseRegistry: { unavailable: true, reason: "down" } });
  assert.ok(got.some((f) => f.check === "C-18.8" && f.severity === "error"));
  /* No context, or one naming no registry: blind, never an error it cannot know. */
  for (const ctx of [undefined, {}]) assert.equal((await check(input, ctx)).some((f) => f.check === "C-18.8"), false);
});

test("R32: C-4.2 never throws — a type or a state named by an inherited key (toString, constructor, __proto__) has no declared table, and C-4.2 answers it as any type with none", async () => {
  /** @param {string} from @param {string} to */
  const entry = (from, to) => `\n  - timestamp: "2026-07-02T00:00:00Z"\n    from_state: ${from}\n    to_state: ${to}\n    blurb: "moved"\n    author: member:a`;
  /** @param {Img} img */
  const c42 = async (img) => of(await all(img), "C-4.2");
  for (const key of ["toString", "constructor", "__proto__"]) {
    /* As the document's type: no table, so no finding of C-4.2's own. (At the gate, `checkBundle` runs first and, since
       T40-1 (N809), answers such a type as unknown without throwing; this is C-4.2 as the gate and the audit both run it.) */
    const typed = md({ object_type: key, current_state: "a", prior_state: "b", state_history: entry("b", "a") });
    assert.deepEqual(await c42({ "bundle.md": typed }), [], key);
    assert.deepEqual(await c42(image([{ key: "k1", text: md() }, { key: "k2", text: typed }])), [], `${key}, with a record`);
    /* As a state inside a declared table: an undeclared state carries no edges, as any unknown state, and no throw. */
    const stated = md({ current_state: "collected", prior_state: key, state_history: entry(key, "collected") });
    assert.deepEqual(await c42({ "bundle.md": stated }), [], `${key} as a from_state`);
  }
  /* A declared type is still asked: the inherited keys change nothing for it. */
  const illegal = md({ current_state: "collected", prior_state: "verified", state_history: entry("verified", "collected") });
  assert.deepEqual((await c42({ "bundle.md": illegal })).map((f) => f.severity), ["error"]);
});
