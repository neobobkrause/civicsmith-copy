/* ratification R42 (T39; N805, K2308): a scheduled publication stopped by the commit's own refusal. A case edition
   carrying a real photo as the copy its marks derive (case-carriage R9–R14, reached through publication) is signed
   for a set time (`op=publishat`, R40) into publish-schedule's real waiting list (its R1; N823); a mark on the photo is
   withdrawn after signing; publish-schedule's own `publishDue` (its R2), run past the time, hands the edition to the publisher this
   module registered (R43), whose commit is refused C-122.6 `PHOTO_MARKS_CHANGED_SINCE`. The edition is stopped
   `SCHEDULED_CHECK_REFUSED` (C-58.10), its `cause` the commit's own code, check and translation, and nothing is
   committed. Driven at the module's interface, over the real publish-schedule, publication and case-carriage. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { deflateSync } from "node:zlib";
import { world, plane, newKey, signCase, cleanCase, fmText, CASE_BODY, V, NOW, sha } from "./fixture.mjs";
import { caseRatifyOp } from "../../../src/ratification/ops.mjs";
import { caseConclusionRowLines, rowOf } from "../../../src/ratification/index.mjs";
import { rowOf as publicationRowOf } from "../../../src/publication/checks.mjs";
import { materialsLines } from "../../../src/case-grammar/index.mjs";
import { publishScheduleOf } from "../../../src/publish-schedule/index.mjs";
import { word } from "../../../src/setup-words/index.mjs";
import { readWordsFile } from "../../../src/setup-words/build.mjs";
/** @import { CaseDocumentFacts, CaseCommit, MemberStop } from "../../../src/ratification/index.mjs" */
/** @import { AttestingKey } from "../../../src/credentials/index.mjs" */
/** @import { CarriageRefusal, MarkAnswer } from "../../../src/case-carriage/index.mjs" */
/** @import { FixtureRow, PlaneReply } from "./fixture.mjs" */
/** A provider's answer, or a value past its stated kind, read as it is: its kind left unstated until the provider takes what this file
 *  reads (ARCH, PR 2039: a conversion leaves unstated what a provider cannot yet take). @param v */
const unstated = (v) => v;

/** The case document facts a test steers, with the attribution and signers it sets beside them.
 *  @typedef {CaseDocumentFacts & {attribution: {reached: string[], legacy: string[], stated: string[], current: string[]},
 *    signers: AttestingKey[]}} SteeredFacts */
/** `op=publishat`'s store half answer as the test reads it (this module's own op). @typedef {{ok?: boolean, state?: unknown,
 *  publish_at?: unknown}} WaitingRead */
/** `op=caseratify`'s answer as the test reads it (this module's own op). @typedef {{reason?: unknown, check?: unknown,
 *  refusals?: unknown}} RefusedRead */
/** the value the test reads next, which it requires to be there @template T @param {T | undefined | null} v @returns {T} */
const present = (v) => { assert.ok(v !== undefined && v !== null, "the value read is there"); return v; };
/** A commit's answer the test requires to be refused: its refusal, or the test fails here.
 *  @param {CaseCommit} c */
const commitRefused = (c) => { const r = present(c); if (r.ok) return assert.fail(`expected a refusal: ${JSON.stringify(r)}`); return r; };
/** A mark case-carriage's `obscureMark` made (its R9), which the test requires: its answer, or the test fails here.
 *  @param {CarriageRefusal | MarkAnswer} m @returns {MarkAnswer} */
const markMade = (m) => { if (!m.ok) return assert.fail(`mark refused: ${JSON.stringify(m)}`); return m; };

/* DEC-187 (4): the words C-122.6 answers after signing, read by key from the design stream's `words.json` through setup-words' reader */
const WORDS = readWordsFile();
const SIGNED_WORDS = (WORDS.words.find((x) => x.key === "photo.refused.changed.signed") ?? assert.fail("words.json holds the key")).en;

const Q1 = "INQ-2026-0001-first", CASE = "CASE-2026-0001", PHOTO = "INFO-2026-0020-photo";
const OWN = { version: "first", claim: "the council approved it", falsifier: "f", falsifier_override: null,
              by: "member:alice", at: "2026-09-27T10:00:00Z" };
const AT = { date: "2026-10-09", time: "09:30" };

/** The act's answer the Worker half relays, as this module's own op writes it (its own channel), from the reply the
 *  stand-in plane's `json` built. @param {PlaneReply} res @returns {RefusedRead} */
const bodyOf = (res) => /** @type {RefusedRead} this module's own answer */ (res.body);

/* A small RGB PNG (8-bit, not interlaced), never black. */
/** @param {number} width @param {number} height @returns {Buffer} */
function png(width, height) {
  const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (/** @type {Buffer} */ b) => { let c = 0xffffffff; for (const x of b) c = (crcT[(c ^ x) & 0xff] ?? 0) ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (/** @type {string} */ t, /** @type {Buffer} */ d) => { const tb = Buffer.from(t, "latin1"), l = Buffer.alloc(4), c = Buffer.alloc(4);
    l.writeUInt32BE(d.length); c.writeUInt32BE(crc(Buffer.concat([tb, d]))); return Buffer.concat([l, tb, d, c]); };
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) raw.set([40 + x * 7, 40 + y * 11, 120], y * (width * 3 + 1) + 1 + x * 3);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr),
                        chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

/* The world with publish-schedule's real set-time services (its R1, R2) and case-carriage holding obscured copies; a photo
   captured by an information bundle and marked twice; a /6 case document Alice (the project's owner, with an attesting
   key) may sign, carrying the photo as the copy its marks derive; signed for a set time through op=publishat. */
async function signedForLater() {
  /** @type {Map<string, Buffer>} */
  const held = new Map();
  const bucket = {
    put: async (/** @type {string} */ k, /** @type {Uint8Array} */ b) => { held.set(k, Buffer.from(b)); return { key: k }; },
    get: async (/** @type {string} */ k) => (held.has(k) ? { arrayBuffer: async () => held.get(k) } : null),
    head: async (/** @type {string} */ k) => (held.has(k) ? { size: held.get(k)?.length } : null) };
  const w = world({ carriage: { bucket, store: "bio" } });
  const key = await newKey();
  w.member("alice", { signer: key });
  w.record.setSetting("jurisdiction_profiles", ["test-port-ellery"], V("alice"));
  w.r.registerHoldReader({ holdsOn: () => ({ held: false }) });
  const P = w.project("Team", "alice");
  w.inquiry(Q1);
  w.bv.conc.set(w.key(P, Q1), unstated(OWN));

  /* the photo: a capture of an information bundle, held in the evidence store, registered (provenance's `register`
     read contract) and recorded with an image's type */
  const bytes = png(20, 20), p = sha(bytes), path = "snapshots/photo.png";
  w.info(PHOTO);
  w.st.sql.exec(`INSERT INTO register (capture_sha, bundle_id, path, encoding, bytes, registered) VALUES (?, ?, ?, 'binary', ?, ?)`,
                p, PHOTO, path, bytes.length, NOW);
  w.st.sql.exec(`INSERT INTO files (bundle_id, path, content, blob_sha, bytes, sha256) VALUES (?, ?, NULL, ?, ?, ?)`,
                PHOTO, path, p, bytes.length, p);
  w.st.sql.exec(`INSERT INTO files (bundle_id, path, content, blob_sha, bytes, sha256) VALUES (?, 'data/provenance.json', ?, NULL, 0, ?)`,
                PHOTO, JSON.stringify({ documents: [{ file: path, capture: { method: "acquire", grade: "B", sha256: p,
                  encoding: "binary", bytes: bytes.length, content_type: "image/png" } }] }), "0".repeat(64));
  w.evidence.set(`bio/captures/${p}`, bytes);
  const cc = w.realPub.caseCarriage;
  const m1 = await cc.obscureMark({ captureSha: p, areas: [{ rect: [1, 1, 6, 6], kind: "person" }], by: V("alice") });
  const m2 = await cc.obscureMark({ captureSha: p, areas: [{ rect: [10, 10, 15, 15], kind: "plate" }], by: V("alice") });
  assert.equal(m1.ok && m2.ok, true, JSON.stringify([m1, m2]));

  const conc = w.r.caseConclusionFor(P, Q1, V("alice"), "open");
  const { materials, ...doc } = cleanCase({ caseId: CASE, edition: 1, project: P, members: [{ id: Q1, pin: w.sha(Q1) }] });
  assert.deepEqual(materials, []);
  const asCopy = { ref: PHOTO, kind: "document", sha: p, text_sha: null, origin: null, archived_copy: null,
                   rests_under: "supporting", obscured: { copy: present(markMade(m2).copy).sha256, label: "Parts of this photo are covered." } };
  const text = fmText(doc, { raw: ["case_conclusions:", ...caseConclusionRowLines(Q1, conc), ...materialsLines([asCopy])],
                             body: CASE_BODY });
  const docSha = w.caseDoc(CASE, 1, text);
  /** @type {SteeredFacts} */
  const facts = { ok: true, doc: { case_id: CASE, edition: 1, doc_sha: docSha, text },
                  attribution: { reached: [], legacy: [], stated: [], current: [] },
                  signers: w.credentials.attestingKeys(), memberBasis: null, priorCase: null };
  w.pub.facts.set(`${CASE}#1`, facts);
  const sig = await signCase(key, CASE, 1, docSha);
  const body = { caseId: CASE, edition: 1, docSha, sigArmored: sig, attestorKey: key.keyB64, attestorMember: "alice",
                 gateVersion: "g1", deliveredBy: "member:alice", at: AT };
  const waiting = /** @type {WaitingRead} the publishat arm's answer */ (w.op("publishat", {}, body));
  assert.equal(waiting.ok, true, JSON.stringify(waiting));
  assert.equal(waiting.state, "waiting");
  const pastItsTime = new Date(Date.parse(String(waiting.publish_at)) + 3600e3).toISOString();
  return { w, cc, p, m2, pastItsTime, body, docSha, sig };
}

/** @param {{row: (q: string, ...a: unknown[]) => FixtureRow | null, count: (t: string) => unknown}} w */
const nothingCommitted = (w) => {
  assert.equal(w.row(`SELECT sig_armored FROM case_documents WHERE case_id=?`, CASE)?.sig_armored, null, "the document is unsigned");
  assert.equal(w.count("published_cases"), 0, "no case edition committed");
};

test("R42 (T39, T40; N811, DEC-187 (4)): a photo's mark withdrawn after signing stops the waiting edition at its time: publishDue finds it stopped SCHEDULED_CHECK_REFUSED (C-58.10), its cause the commit's own PHOTO_MARKS_CHANGED_SINCE (C-122.6) with the commit's own translation, words.json's photo.refused.changed.signed read by key, and nothing is committed", async () => {
  const s = await signedForLater();
  /** @type {CaseCommit[]} */
  const answered = [];
  const real = s.w.publication.commitCaseEdition;
  s.w.publication.commitCaseEdition = (a) => { const c = real(a); answered.push(c); return c; };
  const wd = await s.cc.obscureMarkWithdraw({ captureSha: s.p, mark: s.m2.mark, reason: "not a plate after all", by: V("alice") });
  assert.equal(wd.ok, true, JSON.stringify(wd));
  const due = await unstated(s.w.schedule).publishDue(s.pastItsTime);
  assert.equal(due.ok, true, JSON.stringify(due));
  assert.equal(due.taken.length, 1);
  const [taken] = due.taken;
  assert.equal(taken.state, "stopped", JSON.stringify(taken));
  const commitsOwn = unstated(commitRefused(answered.at(-1)));
  assert.equal(commitsOwn.reason, "PHOTO_MARKS_CHANGED_SINCE", JSON.stringify(commitsOwn));
  /* publication R33 (T40; DEC-187 (4)): after signing, C-122.6's sentence is the design stream's, by key, `{photo}` filled */
  const template = SIGNED_WORDS.split(/\{photo\}/).map((/** @type {string} */ x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  assert.match(commitsOwn.translation, new RegExp(`^${template.join(".+")}$`), "words.json's photo.refused.changed.signed");
  assert.equal(taken.reasons.length, 1, JSON.stringify(taken.reasons));
  const [stop] = taken.reasons;
  assert.deepEqual([stop.code, stop.check, stop.translation],
                   ["SCHEDULED_CHECK_REFUSED", "C-58.10", rowOf("SCHEDULED_CHECK_REFUSED").translation]);
  assert.deepEqual([stop.cause.code, stop.cause.check, stop.cause.translation],
                   [commitsOwn.code, commitsOwn.check, commitsOwn.translation], "the commit's own code, check and translation");
  assert.match(stop.cause.detail, /photo/);
  /* publish-schedule R2 records the stop with that cause, as listed (its R4) */
  const listed = unstated(s.w.schedule).scheduledEditions({ case: CASE });
  const entry = (present(listed).editions || []).find((e) => Number(e.edition) === 1);
  assert.equal(present(entry).state, "stopped", JSON.stringify(listed));
  nothingCommitted(s.w);
});

test("R42 (T39), R43 (N823): negative control: with the marks as signed, publishDue past the time publishes the same waiting edition through the publisher this module registered with the publish-schedule it created on the host", async () => {
  const s = await signedForLater();
  assert.equal(s.w.schedule, publishScheduleOf(s.w.host), "the one publish-schedule of this host, created by this module");
  const due = await unstated(s.w.schedule).publishDue(s.pastItsTime);
  assert.equal(due.taken.length, 1);
  assert.equal(due.taken[0].state, "published", JSON.stringify(due.taken[0]));
  assert.equal(s.w.count("published_cases"), 1);
});

/* publication R57 (T39; K2370): when C-122.6 and C-122.7 both hold, the commit answers both in `refusals`, the first
   also at top level, each `{reason, code, check, translation, photos|documents, detail}`. Built against that stated
   shape until publication's merge: the commit here answers it as stated, over the real case and signature. */
const PHOTO_REFUSAL = { ok: false, ...publicationRowOf("PHOTO_MARKS_CHANGED_SINCE"), reason: "PHOTO_MARKS_CHANGED_SINCE",
  photos: [{ ref: PHOTO, sha: "ab".repeat(32), why: "a mark was withdrawn since the case was prepared" }],
  detail: "1 photo(s) this case document carries cannot be published as prepared" };
const DOCUMENT_REFUSAL = { ok: false, reason: "DOCUMENT_COPY_CHANGED_SINCE", code: "DOCUMENT_COPY_CHANGED_SINCE",
  check: "C-122.7", translation: "A document's publication copy changed after this case was prepared.",
  documents: [{ ref: "INFO-2026-0030-letter", sha: "cd".repeat(32), why: word("document.refused.changed") }],
  detail: "1 member document(s) this case document carries cannot be published as prepared" };
const BOTH = { ...PHOTO_REFUSAL, caseId: CASE, edition: 1, refusals: [PHOTO_REFUSAL, DOCUMENT_REFUSAL] };

test("R42 (T39; K2370): a commit refusing both C-122.6 and C-122.7 stops the waiting edition with one SCHEDULED_CHECK_REFUSED entry per refusal, each cause that refusal's own code, check and translation, in the commit's order; nothing committed", async () => {
  const s = await signedForLater();
  s.w.publication.commitCaseEdition = () => BOTH;
  const due = await unstated(s.w.schedule).publishDue(s.pastItsTime);
  const [taken] = due.taken;
  assert.equal(taken.state, "stopped", JSON.stringify(taken));
  assert.deepEqual(taken.reasons.map((/** @type {MemberStop} */ x) => [x.code, x.check, x.translation]),
                   [["SCHEDULED_CHECK_REFUSED", "C-58.10", rowOf("SCHEDULED_CHECK_REFUSED").translation],
                    ["SCHEDULED_CHECK_REFUSED", "C-58.10", rowOf("SCHEDULED_CHECK_REFUSED").translation]]);
  assert.deepEqual(taken.reasons.map((/** @type {MemberStop} */ x) => [x.cause?.code, x.cause?.check, x.cause?.translation, x.cause?.detail]),
                   [PHOTO_REFUSAL, DOCUMENT_REFUSAL].map((r) => [r.code, r.check, r.translation, r.detail]));
  nothingCommitted(s.w);
  /* one refusal alone, with no `refusals` list, is one entry */
  const one = await signedForLater();
  one.w.publication.commitCaseEdition = () => ({ ...DOCUMENT_REFUSAL, caseId: CASE, edition: 1 });
  const [t1] = (await unstated(one.w.schedule).publishDue(one.pastItsTime)).taken;
  assert.deepEqual(t1.reasons.map((/** @type {MemberStop} */ x) => [x.code, x.cause?.code, x.cause?.check]),
                   [["SCHEDULED_CHECK_REFUSED", "DOCUMENT_COPY_CHANGED_SINCE", "C-122.7"]]);
  nothingCommitted(one.w);
});

test("R3 (T39; K2370): op=caseratify's answer relays the commit's refusals as the commit answered them, at the store half and through the Worker half; nothing committed", async () => {
  const s = await signedForLater();
  s.w.schedule.scheduledEditions = () => ({ editions: [], cursor: null });   /* nothing waiting: the commit is asked */
  s.w.publication.commitCaseEdition = () => BOTH;
  const { at: _unread, ...signed } = s.body;   /* the act at once: no set time */
  const store = await s.w.r.ratifyCaseDocument(signed);
  assert.deepEqual(store, BOTH);
  const p = plane(s.w);
  const res = await caseRatifyOp(p.request({ caseId: CASE, edition: 1, expectedSha: s.docSha, sig: s.sig }), unstated(p.stub), p.ctx);
  const answer = bodyOf(res);
  assert.equal(res.status, 409, JSON.stringify(answer));
  assert.deepEqual([answer.reason, answer.check, answer.refusals], [BOTH.reason, BOTH.check, BOTH.refusals]);
  nothingCommitted(s.w);
});
