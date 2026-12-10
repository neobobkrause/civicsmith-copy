/* public-read — K899 (1), Bob's ruling: text a member reads says "record" where it said "bundle"; identifiers stay
   (`bundle_id`, `bundle_sha`, `bundle.md`, the tables, the codes, the kinds, every field name). Driven at the module's
   interface: the Worker's `op=publishedcase` (R3), its argument refusal and its verification sentence, and the store
   side's answers (R1–R4) over a published case, a loose edition and the refusals. Every human sentence in them is read,
   and none holds the word outside an identifier. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, stubOf, bucket, SIG } from "./fixture.mjs";
import { bindPublishedPlane, publishedRoutes } from "../../../src/publication/worker.mjs";
import { localize } from "../../../src/setup-words/index.mjs";
import { okOf, resultOf } from "./fixture.mjs";
/** @import { Bucket, Query } from "./fixture.mjs" */
/** A test world. @typedef {ReturnType<typeof world>} World */
/** The Worker's argument refusal, as these tests read it. @typedef {{reason?: unknown, op?: unknown, argument?: unknown, shape?: unknown, error?: unknown}} ArgumentRefusal */
/** The Worker's `publishedcase` answer, as these tests read it.
 *  @typedef {{ok?: unknown, caseId?: unknown, findings: {bundle_id?: unknown, bundle_sha?: unknown}[], verification: {detail?: unknown, findings: {bundle_id?: unknown}[]}}} PublishedCaseAnswer */
/** A list's first item; as reading a member of nothing, a TypeError where the list is empty.
 *  @template T @param {T[]} list @returns {T} */
const firstOf = (list) => { const x = list[0]; if (x === undefined) throw new TypeError("the list is empty"); return x; };

/** @param {unknown} o @param {number} [status] */
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
bindPublishedPlane({
  json, STORE_SILENT_REASON: "STORE_DID_NOT_ANSWER", STORE_SILENT_DETAIL: "silent", PUBLISHED_STORE: "bio",
  doAnswer: /** @param {Promise<Response> | Response} res */ async (res) => {
                             /** @type {unknown} */ let out = null; try { out = await (await res).json(); } catch { out = null; }
                             return out && okOf(out) === true ? { answered: true, result: resultOf(out) } : { answered: false }; },
  storeSilent: /** @param {string} op */ (op) => json({ ok: false, reason: "STORE_DID_NOT_ANSWER", op }, 502),
  requiredArgument: /** @param {string} op @param {string} argument @param {string} shape @param {string} [error] */ (op, argument, shape, error) => ({ ok: false, reason: "REQUIRED_ARGUMENT_MISSING", op, argument, shape, error }),
});
/** @param {World} w @param {{PUBLISHED: Bucket}} env @param {string} op @param {Query} [q] */
const call = async (w, env, op, q = {}) => {
  const url = new URL(`https://plane/?op=${op}`);
  for (const [k, v] of Object.entries(q)) url.searchParams.set(k, String(v));
  return publishedRoutes({ op, url, env, stub: stubOf(w) });
};

const F = "INQ-2026-0001", DOC = "INFO-2026-0001-minutes";
/* The word, outside an identifier: `bundle_id`, `bundle_sha`, `bundle.md`, `published_bundles`, `to_bundle`, ... and
   the kind value "bundle" are identifiers; a sentence's "bundle" or "bundles" is not. */
const IDENT = /[\w.`]*bundles?[\w.`]*/gi;
/** @param {unknown} s */
const wordOutsideIdentifiers = (s) => (String(s).match(IDENT) || []).filter((m) => /^bundles?$/i.test(m));
/* Every string value in an answer that reads as a sentence (holds a space), wherever it sits, with its path. */
/** @param {unknown} v @returns {v is unknown[]} */
const isList = (v) => Array.isArray(v);
/** An answer's object, read member by member. @typedef {{readonly [key: string]: unknown}} ReadRecord */
/** @param {unknown} v @returns {v is ReadRecord} */
const isRecord = (v) => !!v && typeof v === "object";
/** @param {unknown} node @param {string} [path] @param {[string, string][]} [out] @returns {[string, string][]} */
function sentences(node, path = "", out = []) {
  if (typeof node === "string") { if (/\s/.test(node)) out.push([path, node]); return out; }
  if (isList(node)) { node.forEach((v, i) => sentences(v, `${path}[${i}]`, out)); return out; }
  if (isRecord(node)) for (const [k, v] of Object.entries(node)) {
    /* the signed bytes are the member's own text, served as signed; they are not this module's words */
    if (k === "text" || k === "document" || k === "manifest") continue;
    sentences(v, path ? `${path}.${k}` : k, out);
  }
  return out;
}
/** @param {unknown} answer @param {string} label */
const noWord = (answer, label) => {
  const hits = sentences(answer).filter(([, s]) => wordOutsideIdentifiers(s).length);
  assert.deepEqual(hits, [], `${label}: a sentence a member reads says "bundle"`);
};

function published() {
  const w = world();
  w.member("olive");
  const proj = w.project("Parks", "olive");
  w.doc(DOC);
  w.inquiry(F, { legs: [{ target: DOC }] });
  const pin = w.head(F);
  w.prepare("CASE-2026-0001", 1, { project: proj, roles: [{ target: F, version_sha: pin }] });
  assert.equal(w.signCase("CASE-2026-0001", 1, { project: proj, roster: [{ bundle_id: F, version_sha: pin, role: "load_bearing" }] }).ok, true);
  const text = w.text(F);
  assert.equal(w.signFinding(F, { shas: [{ sha256: pin, path: "bundle.md", kind: "bundle", bytes: Buffer.byteLength(text) }] }).ok, true);
  assert.equal(w.signFinding(DOC, { sig: SIG(7) }).ok, true);
  const env = { PUBLISHED: bucket() };
  env.PUBLISHED.m.set(`bio/published/${pin}`, new TextEncoder().encode(text));
  env.PUBLISHED.m.set(`bio/published/${w.head(DOC)}`, new TextEncoder().encode(w.text(DOC)));
  return { w, env, pin };
}

test("R3 (K899 (1)) publishedcase's argument refusal asks for a record id or a record sha, its identifiers unchanged", async () => {
  const { w, env } = published();
  const r = await call(w, env, "publishedcase", {});
  assert.equal(r.status, 400);
  /* R2: the Worker's own answer, decoded */
  const b = /** @type {ArgumentRefusal} */ (await r.json());
  assert.deepEqual([b.reason, b.op, b.argument], ["REQUIRED_ARGUMENT_MISSING", "publishedcase", "id or sha256"]);
  assert.equal(b.shape, "id=<record id> (optional &edition=N) or sha256=<64 lowercase hex>");
  assert.equal(b.error, "publishedcase requires id=<record id> (with an optional &edition=N, latest by default) or "
                      + "sha256=<the record sha of an edition>");
  noWord(b, "the argument refusal");
});

test("R3 (K899 (1)) the Worker's published case says each finding's signature covers its own record sha, and no sentence it serves says bundle", async () => {
  const { w, env, pin } = published();
  /* R2: the Worker's own answer, decoded */
  const c = /** @type {PublishedCaseAnswer} */ (await (await call(w, env, "publishedcase", { id: "CASE-2026-0001" })).json());
  assert.equal(c.ok, true);
  assert.equal(c.verification.detail, localize("public-read.worker.tamper_evident_not_tamper_proof", "tamper-EVIDENT, not tamper-proof: every part is named by sha256 in the manifest, the manifest answers by its own sha256, and EACH FINDING's signature covers that finding's own record sha. Nothing here prevents a modified copy; everything here makes one detectable by anyone holding it, without the cooperation of this team's Civicsmith."));
  /* the identifiers are unchanged */
  assert.deepEqual([firstOf(c.findings).bundle_id, firstOf(c.findings).bundle_sha, firstOf(c.verification.findings).bundle_id], [F, pin, F]);
  noWord(c, "the published case");
  const loose = /** @type {PublishedCaseAnswer} */ (await (await call(w, env, "publishedcase", { id: DOC })).json());
  assert.deepEqual([loose.ok, loose.caseId], [true, null]);
  noWord(loose, "a loose edition");
});

test("R1 R2 R3 R4 (K899 (1)) the store side's answers and refusals say no bundle in any sentence", () => {
  const { w, pin } = published();
  for (const [op, q] of [["publishedcase", { id: "CASE-2026-0001" }], ["publishedcase", { id: DOC }],
                         ["publishedcase", { id: "NOPE" }], ["publishedcase", { sha256: pin }], ["verify", { sha256: pin }],
                         ["publishedlist", {}], ["publishededitions", { id: F }], ["publishededitions", {}],
                         ["publishedmanifest", {}]])
    noWord(w.read(op, q), `${op} ${JSON.stringify(q)}`);
});

/* T47-29 (N954): K899 over every sentence a reader meets, not the named answers only. */
import { everyAnswer, sentences as everySentence } from "./served.mjs";
test("R1 R2 R3 R4 R5 R6 R7 R17 R18 R21 R30 (K899 (1); T47-29) every human sentence this module serves, on every route and in every packaging, every refusal and every row, says no bundle outside an identifier (negative control: the walk finds the word planted in a sentence)", async () => {
  const all = await everyAnswer();
  assert.ok(all.length > 50, "every route, packaging, refusal and row is gathered");
  let read = 0;
  for (const [where, answer] of all) for (const [path, s] of everySentence(answer)) {
    read++;
    assert.deepEqual(wordOutsideIdentifiers(s), [], `${where} ${path}: ${s.slice(0, 160)}`);
  }
  assert.ok(read > 200, `the walk read the sentences (${read})`);
  /* the identifiers stay */
  assert.ok(all.some(([, a]) => JSON.stringify(a).includes('"bundle_id"')), "bundle_id is still the field's name");
  assert.deepEqual(wordOutsideIdentifiers("a bundle of facts, and `bundle_id`"), ["bundle"], "negative control");
  bindPublishedPlane({
    json, STORE_SILENT_REASON: "STORE_DID_NOT_ANSWER", STORE_SILENT_DETAIL: "silent", PUBLISHED_STORE: "bio",
    doAnswer: /** @param {Promise<Response> | Response} res */ async (res) => {
                             /** @type {unknown} */ let out = null; try { out = await (await res).json(); } catch { out = null; }
                               return out && okOf(out) === true ? { answered: true, result: resultOf(out) } : { answered: false }; },
    storeSilent: /** @param {string} op */ (op) => json({ ok: false, reason: "STORE_DID_NOT_ANSWER", op }, 502),
    requiredArgument: /** @param {string} op @param {string} argument @param {string} shape @param {string} [error] */ (op, argument, shape, error) => ({ ok: false, reason: "REQUIRED_ARGUMENT_MISSING", op, argument, shape, error }),
  });
});
