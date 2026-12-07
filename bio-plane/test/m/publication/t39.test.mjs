/* publication — T39 (T39-11): the commit refuses a member document whose publication copy is not the one the case was
   prepared with, `DOCUMENT_COPY_CHANGED_SINCE` (R57, R33's C-122.7; N806, K2333), from `case-carriage.marksLapsed`'s
   rows of `kind` `document` (its R13); its photo rows stay C-122.6, and both are answered when both hold.
   `marksLapsed` is driven by a stand-in on the host's one case-carriage answering exactly its shape (`[{ref, sha, kind,
   why}]`), so each lapse is exact; case-carriage's own tests judge when a document's copy lapses.
   A waiting edition's stop by C-122.6 or C-122.7 (was R67's test here) moved with publishing at a set time to
   `publish-schedule` (its R2; T41, K2438). Driven at the module's interface. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { planeWorld as world, infoMd } from "./fixture.mjs";
import { rowOf, CASE_SOURCES_CHECKS, PUBLICATION_WORDS } from "../../../src/publication/checks.mjs";
import { caseCarriageOf } from "../../../src/case-carriage/index.mjs";
import { parseFrontmatter } from "../../../src/record-grammar/index.mjs";

const CASE = "CASE-2026-0001";
const S1 = "ab".repeat(32), S2 = "cd".repeat(32), S3 = "ef".repeat(32);
/** @import { MarkLapse } from "../../../src/case-carriage/index.mjs" */
/** @param {string} ref @param {string} sha @param {string} [why] @returns {MarkLapse} */
const DOC = (ref, sha, why = "stale copy") => ({ ref, sha, kind: "document", why });
/** @param {string} ref @param {string} sha @param {string} [why] @returns {MarkLapse} */
const PHOTO =(ref, sha, why = "a mark was withdrawn since the case was prepared") => ({ ref, sha, kind: "photo", why });
/** @param {{ref: string | null, sha: string | null, why: string}} row */
const named = ({ ref, sha, why }) => ({ ref, sha, why });
/** @param {unknown} v @returns {v is readonly unknown[]} */
const isList = (v) => Array.isArray(v);

function base() {
  const w = world();
  w.member("olive");
  const proj = w.project("Parks", "olive");
  const p = w.promote("INFO-2026-0101-first", infoMd("INFO-2026-0101-first"), "information");
  assert.equal(p.ok, true, JSON.stringify(p));
  assert.ok(typeof p.bundleSha === "string");
  const roles = [{ target: "INFO-2026-0101-first", version_sha: p.bundleSha }];
  const roster = roles.map((r) => ({ bundle_id: r.target, version_sha: r.version_sha }));
  const cc = caseCarriageOf(w.host);
  w.prepare(CASE, 1, { project: proj, roles });
  return { w, proj, roster, cc, sign: () => w.signCase(CASE, 1, { project: proj, roster }) };
}

const WORDS = new URL("../../../../docs/development/ux-substrate/screens/words.json", import.meta.url);

test("R33 (T41) C-122.7 DOCUMENT_COPY_CHANGED_SINCE is held once in this module's C-122 family, its translation words.json's document.refused.changed, read by key, verbatim and protected (DEC-188 (7)), raised at the commit's document-copy site", () => {
  const list = JSON.parse(readFileSync(WORDS, "utf8"));
  const words = isList(list) ? list : (typeof list === "object" && list !== null && "words" in list && list.words) || [];
  assert.ok(isList(words));
  const hits = words.filter((x) => typeof x === "object" && x !== null && "key" in x && x.key === "document.refused.changed");
  assert.equal(hits.length, 1, "one word in words.json");
  const hit = hits[0];
  assert.ok(typeof hit === "object" && hit !== null);
  const en = "en" in hit ? hit.en : undefined;
  assert.deepEqual(["protected" in hit ? hit.protected : undefined, "note" in hit ? hit.note : undefined],
                   [true, "DOCUMENT_COPY_CHANGED_SINCE"]);
  assert.equal(PUBLICATION_WORDS["document.refused.changed"], en, "held verbatim, by key");
  assert.deepEqual(rowOf("DOCUMENT_COPY_CHANGED_SINCE"), {
    code: "DOCUMENT_COPY_CHANGED_SINCE", check: "C-122.7", translation: en });
  /* negative control: C-122.6's words are another key's */
  assert.notEqual(rowOf("PHOTO_MARKS_CHANGED_SINCE").translation, en);
  assert.equal(CASE_SOURCES_CHECKS.DOCUMENT_COPY_CHANGED_SINCE.where,
               "src/publication/index.mjs commitCaseEdition > is-document-copy-current");
  assert.equal(Object.values(CASE_SOURCES_CHECKS).filter((x) => x.check === "C-122.7").length, 1, "held once");
  assert.equal(Object.values(CASE_SOURCES_CHECKS).filter((x) => x.check === "C-122.6").length, 1, "C-122.6 unchanged beside it");
});

test("R57 (T39) R33 every row case-carriage answers with kind document refuses the commit DOCUMENT_COPY_CHANGED_SINCE (C-122.7), naming each (at most 200), and nothing is committed; asked of the document's front matter; none lapsed commits", () => {
  const { w, cc, sign } = base();
  /** @type {unknown[]} */
  const asked = [];
  const lapses = [
    [DOC("INFO-2026-0030-letter", S1)],
    [DOC("INFO-2026-0030-letter", S1, "needs copy"),
     DOC("INFO-2026-0031-memo", S2, "its state cannot be read")],
  ];
  const before = w.snapshot();
  for (const answer of lapses) {
    cc.marksLapsed = (/** @type {unknown} */ fm) => { asked.push(fm); return answer; };
    const r = sign();
    const row = rowOf("DOCUMENT_COPY_CHANGED_SINCE");
    assert.ok("code" in r);
    assert.deepEqual({ ok: r.ok, reason: r.reason, code: r.code, check: r.check, translation: r.translation, caseId: r.caseId,
                       edition: r.edition, documents: "documents" in r ? r.documents : undefined,
                       photos: "photos" in r ? r.photos : undefined },
                     { ok: false, reason: "DOCUMENT_COPY_CHANGED_SINCE", ...row, caseId: CASE, edition: 1,
                       documents: answer.map(named), photos: undefined });
    assert.match(r.detail, /Prepare the case again/);
    assert.ok("refusals" in r);
    assert.deepEqual(r.refusals.map((x) => [x.reason, x.code, x.check, x.translation]),
                     [["DOCUMENT_COPY_CHANGED_SINCE", row.code, row.check, row.translation]]);
    assert.deepEqual(w.snapshot(), before, "nothing is committed");
  }
  const prepared = w.row(`SELECT text FROM case_documents WHERE case_id=?`, CASE);
  assert.ok(prepared !== null && typeof prepared.text === "string");
  assert.deepEqual(asked[0], parseFrontmatter(prepared.text).data,
                   "the document's front matter");
  /* at most 200 named */
  cc.marksLapsed = () => Array.from({ length: 250 }, (_, i) => DOC(`R${i}`, S1));
  const many = sign();
  assert.equal("reason" in many ? many.reason : undefined, "DOCUMENT_COPY_CHANGED_SINCE");
  assert.ok("documents" in many);
  assert.equal(many.documents.length, 200);
  assert.deepEqual(w.snapshot(), before);
  /* negative control: none lapsed commits */
  cc.marksLapsed = () => [];
  assert.equal(sign().ok, true, "none lapsed commits");
});

test("R57 (T39) R33 photo rows stay C-122.6 (kind photo, or a row stating no kind); when both hold both are answered, C-122.6 first and refusals listing each with the rows it names; nothing is committed", () => {
  const { w, cc, sign } = base();
  const before = w.snapshot();
  /* photo rows alone: C-122.6, no document named */
  for (const photo of [PHOTO("INFO-2026-0020-photo", S3), { ref: "INFO-2026-0020-photo", sha: S3, why: "a photo carried whole" }]) {
    cc.marksLapsed = /** @type {any} a stand-in outside case-carriage's stated kind, left unstated (ARCH: "A conversion leaves unstated what a provider cannot yet take"; waits on case-carriage) */ (() => [photo]);
    const r = sign();
    assert.deepEqual([r.ok, "reason" in r ? r.reason : undefined, "check" in r ? r.check : undefined,
                      "documents" in r ? r.documents : undefined], [false, "PHOTO_MARKS_CHANGED_SINCE", "C-122.6", undefined]);
    assert.deepEqual("photos" in r ? r.photos : undefined, [named(photo)]);
    assert.ok("refusals" in r);
    assert.deepEqual(r.refusals.map((x) => x.check), ["C-122.6"]);
  }
  /* both hold, interleaved: each row to its own refusal */
  const p = PHOTO("INFO-2026-0020-photo", S3), d1 = DOC("INFO-2026-0030-letter", S1), d2 = DOC("INFO-2026-0031-memo", S2);
  cc.marksLapsed = () => [d1, p, d2];
  const r = sign();
  assert.ok("code" in r);
  assert.deepEqual({ ok: r.ok, reason: r.reason, ...rowOf(r.code), caseId: r.caseId, edition: r.edition,
                     photos: "photos" in r ? r.photos : undefined },
                   { ok: false, reason: "PHOTO_MARKS_CHANGED_SINCE", ...rowOf("PHOTO_MARKS_CHANGED_SINCE"), caseId: CASE,
                     edition: 1, photos: [named(p)] });
  assert.ok("refusals" in r);
  assert.deepEqual(r.refusals.map((x) => ({ reason: x.reason, code: x.code, check: x.check, translation: x.translation,
                                            photos: "photos" in x ? x.photos : undefined,
                                            documents: "documents" in x ? x.documents : undefined })),
                   [{ reason: "PHOTO_MARKS_CHANGED_SINCE", ...rowOf("PHOTO_MARKS_CHANGED_SINCE"), photos: [named(p)], documents: undefined },
                    { reason: "DOCUMENT_COPY_CHANGED_SINCE", ...rowOf("DOCUMENT_COPY_CHANGED_SINCE"), photos: undefined,
                      documents: [named(d1), named(d2)] }]);
  for (const x of r.refusals) assert.match(x.detail, /Prepare the case again/);
  assert.deepEqual(w.snapshot(), before, "nothing is committed");
  /* an answer that is not a list stays the photos' marks unread (fail closed) */
  cc.marksLapsed = /** @type {any} a stand-in outside case-carriage's stated kind, left unstated (ARCH: "A conversion leaves unstated what a provider cannot yet take"; waits on case-carriage) */ (() => null);
  const unread = sign();
  assert.ok("refusals" in unread);
  assert.deepEqual(["reason" in unread ? unread.reason : undefined, unread.refusals.length], ["PHOTO_MARKS_CHANGED_SINCE", 1]);
  assert.deepEqual(w.snapshot(), before);
});

test("R57 (T39) document rows are read in R57's step, after R51 and before R59: a withdrawn consent is refused first, and a lapsed document copy before another group's withdrawn acceptance", () => {
  const { w, cc, sign } = base();
  /** @type {string[]} */
  const order = [];
  /** @param {object} r @returns {unknown} its reason */
  const reasonOf = (r) => ("reason" in r ? r.reason : undefined);
  cc.sourcesLapsed = /** @type {any} a stand-in outside case-carriage's stated kind, left unstated (ARCH: "A conversion leaves unstated what a provider cannot yet take"; waits on case-carriage) */ (() => { order.push("R51"); return [{ capture: S1 }]; });
  cc.marksLapsed = () => { order.push("R57"); return [DOC("INFO-2026-0030-letter", S1)]; };
  cc.acceptedWorkLapsed = /** @type {any} a stand-in outside case-carriage's stated kind, left unstated (ARCH: "A conversion leaves unstated what a provider cannot yet take"; waits on case-carriage) */ (() => { order.push("R59"); return { withdrawn: [{ ref: "x" }], undisclosed: [] }; });
  assert.equal(reasonOf(sign()), "SOURCE_CONSENT_WITHDRAWN");
  assert.deepEqual(order, ["R51"]);
  cc.sourcesLapsed = () => { order.push("R51"); return []; };
  order.length = 0;
  assert.equal(reasonOf(sign()), "DOCUMENT_COPY_CHANGED_SINCE");
  assert.deepEqual(order, ["R51", "R57"]);
  cc.marksLapsed = () => { order.push("R57"); return []; };
  order.length = 0;
  assert.equal(reasonOf(sign()), "ACCEPTANCE_WITHDRAWN_SINCE");
  assert.deepEqual(order, ["R51", "R57", "R59"]);
  assert.equal(w.count("published_cases"), 0);
});

test("R57 (T39) R33 over the real case-carriage: a member document carried whole while its copy is pending, or one naming a copy that is not its current copy, refuses the commit DOCUMENT_COPY_CHANGED_SINCE naming it, nothing committed; once it is derived clean it commits whole; a document this copy fetched commits whole", async () => {
  /** @type {Map<string, Buffer>} */
  const held = new Map();
  const bucket = {
    put: async (/** @type {string} */ k, /** @type {Uint8Array} */ b) => { held.set(k, Buffer.from(b)); return { key: k }; },
    get: async (/** @type {string} */ k) => { const b = held.get(k); return b !== undefined ? { arrayBuffer: async () => b } : null; },
    head: async (/** @type {string} */ k) => { const b = held.get(k); return b !== undefined ? { size: b.length } : null; } };
  const w = world({ carriage: { bucket, store: "bio" } });
  w.member("olive");
  const proj = w.project("Parks", "olive");
  /** @type {Map<string, Buffer>} */
  const evidence = new Map();
  w.record.evidenceStore = () => ({
    head: async (d) => { const b = evidence.get(String(d)); return b !== undefined ? { size: b.length } : null; },
    get: async (d) => { const b = evidence.get(String(d)); return b !== undefined ? { arrayBuffer: async () => b } : null; },
    put: async (d, b) => {
      if (typeof b === "string") evidence.set(String(d), Buffer.from(b));
      else if (b instanceof ArrayBuffer) evidence.set(String(d), Buffer.from(b));
      else if (b instanceof Uint8Array) evidence.set(String(d), Buffer.from(b));
      else throw new TypeError("a stream is not held here");
    } });
  const MINE = "INFO-2026-0030-letter", FETCHED = "INFO-2026-0031-minutes";
  w.doc(MINE, { fetched: false });
  w.doc(FETCHED);
  /** @param {string} id @returns {string} its capture's sha */
  const shaOf = (id) => {
    const got = w.row(`SELECT capture_sha FROM register WHERE bundle_id=?`, id);
    assert.ok(got !== null && typeof got.capture_sha === "string");
    return got.capture_sha;
  };
  const mine = shaOf(MINE), fetched = shaOf(FETCHED);
  const content = w.row(`SELECT content FROM files WHERE bundle_id=? AND path LIKE 'snapshots/%'`, MINE);
  assert.ok(content !== null && typeof content.content === "string");
  evidence.set(mine, Buffer.from(content.content));
  const cc = caseCarriageOf(w.host);
  const f = w.promote("INFO-2026-0101-first", infoMd("INFO-2026-0101-first"), "information");
  assert.ok(f.ok && typeof f.bundleSha === "string");
  const roster = [{ bundle_id: "INFO-2026-0101-first", version_sha: f.bundleSha }];
  const roles = [{ target: "INFO-2026-0101-first", version_sha: f.bundleSha }];
  /** @param {string} ref @param {string} sha @param {{included: boolean, obscured?: {copy: string, label: string}}} over */
  const row = (ref, sha, over) => ({ ref, kind: "document", sha, text_sha: null, origin: null, archived_copy: null,
                                     rests_under: "load_bearing", ...over });
  let n = 0;
  /** @param {unknown[]} materials */
  const attempt = (materials) => {
    const c = `CASE-2026-000${++n}`;
    w.prepare(c, 1, { project: proj, roles, materials });
    return w.signCase(c, 1, { project: proj, roster });
  };
  /** the commit of `materials`, refused naming the document `ref` at `sha`
   *  @param {unknown[]} materials @param {string} ref @param {string} sha */
  const refused = (materials, ref, sha) => {
    const r = attempt(materials);
    assert.ok("code" in r);
    const photos = "photos" in r ? r.photos : undefined;
    assert.deepEqual({ ok: r.ok, reason: r.reason, ...rowOf(r.code) },
                     { ok: false, reason: "DOCUMENT_COPY_CHANGED_SINCE", ...rowOf("DOCUMENT_COPY_CHANGED_SINCE") });
    assert.ok("documents" in r);
    assert.deepEqual(r.documents.map((x) => [x.ref, x.sha]), [[ref, sha]]);
    assert.equal(photos, undefined);
  };

  /* the member's document carried whole, its copy not yet derived (pending) */
  assert.equal(cc.documentCopy(mine).state, "pending");
  let before = w.snapshot(["published_cases", "published_case_members", "published_shas", "cases"]);
  refused([row(MINE, mine, { included: true })], MINE, mine);
  /* a row naming a copy that is not the document's current copy */
  refused([row(MINE, mine, { included: false, obscured: { copy: "9".repeat(64), label: "x" } })], MINE, mine);
  assert.deepEqual(w.snapshot(["published_cases", "published_case_members", "published_shas", "cases"]), before, "nothing is committed");

  /* a document this copy fetched is carried as captured (negative control) */
  const ok = attempt([row(FETCHED, fetched, { included: true })]);
  assert.equal(ok.ok, true, JSON.stringify(ok));

  /* the member's document derived: plain text carries no details, so it is recorded clean and carried whole */
  const batch = await cc.copyBatch({});
  assert.ok("clean" in batch, JSON.stringify(batch));
  assert.deepEqual([batch.ok, batch.clean, batch.remaining], [true, 1, 0], JSON.stringify(batch));
  assert.equal(cc.documentCopy(mine).state, "clean");
  const r = attempt([row(MINE, mine, { included: true })]);
  assert.equal(r.ok, true, JSON.stringify(r));
});
