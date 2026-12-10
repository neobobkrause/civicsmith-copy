/* promotion's `promote` — requirement-named tests (build/requirements/promotion.md R1–R20). Each test drives the
 * module's exported service over the record-core and membership doubles in ./fixtures.mjs and checks the answer
 * and the record against the requirement its title names. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { makePromotion, staleBaseRefusal, doc, infoDoc, create, revise, sha, EMPTY, T0, T1 } from "./fixtures.mjs";
import { INLINE_MAX, PROMOTION_CHECKS, projectNameKey } from "../../../src/promotion/index.mjs";
import * as P from "../../../src/promotion/index.mjs";
import { STATES, vocabFor, normalizeType, OBJECT_TYPES } from "../../../src/record-grammar/index.mjs";
import * as MEMBERSHIP from "../../../src/membership/index.mjs";
const { CUSTODIAL_CHECKS } = MEMBERSHIP;
import { mintExhausted } from "../../../src/record-core/index.mjs";
/** @import { PromoteAccepted, PromoteAnswer, PromoteIdempotent } from '../../../src/promotion/index.mjs' */
/** @import { MakePromotionOptions } from './fixtures.mjs' */

/**
 * The acceptance a test already expects: a refusal fails the test here, before an acceptance's member is read.
 * @param {PromoteAnswer} a
 * @returns {PromoteAccepted | PromoteIdempotent}
 */
function accepted(a) {
  if (!a.ok) assert.fail(`expected an acceptance: ${JSON.stringify(a)}`);
  return a;
}
/**
 * A first write's acceptance a test already expects: a refusal or an idempotent re-send fails the test here.
 * @param {PromoteAnswer} a
 * @returns {PromoteAccepted}
 */
function wrote(a) {
  if (!a.ok || "idempotent" in a) assert.fail(`expected a first write's acceptance: ${JSON.stringify(a)}`);
  return a;
}
/**
 * A value a test already expects present: null or undefined fails the test here.
 * @template T
 * @param {T | null | undefined} v
 * @param {string} what
 * @returns {T}
 */
function present(v, what) {
  if (v === null || v === undefined) assert.fail(`expected ${what}`);
  return v;
}
/**
 * A live file's inline text, which a test already reads as one: no file, or a file held as a blob, fails the test here.
 * @param {{text: unknown} | {blobSha: unknown} | null} file
 * @returns {string}
 */
function liveText(file) {
  if (!file || !("text" in file) || typeof file.text !== "string") assert.fail("expected the file's inline text");
  return file.text;
}
/**
 * A text a test already reads as one: anything else fails the test here.
 * @param {unknown} v
 * @returns {string}
 */
function asText(v) {
  if (typeof v !== "string") assert.fail(`expected a text, got ${typeof v}`);
  return v;
}

const ID = "INFO-2026-0001";

/** @param {MakePromotionOptions} [extraOver] */
function held(extraOver = {}) {
  const env = makePromotion(extraOver);
  const r = env.p.promote(create(ID, infoDoc(ID)));
  assert.equal(r.ok, true, JSON.stringify(r));
  return { ...env, head: r };
}

test("R1: base is the compare-and-swap (EXISTS, ABSENT, CAS_STALE naming expected and got; a stale base is never taken)", () => {
  const { p, record, head } = held();
  assert.equal(p.promote(create(ID, infoDoc(ID), { snapKey: "k9" })).reason, "EXISTS");
  assert.equal(p.promote(revise("INFO-2026-0404", "f".repeat(64), infoDoc("INFO-2026-0404"))).reason, "ABSENT");
  const before = record.dump();
  const stale = p.promote(revise(ID, "a".repeat(64), infoDoc(ID, { title: "Changed" })));
  assert.equal(stale.reason, "CAS_STALE");
  assert.equal(stale.expected, head.bundleSha);
  assert.equal(stale.got, "a".repeat(64));
  assert.equal(record.dump(), before);
  const ok = p.promote(revise(ID, head.bundleSha, infoDoc(ID, { title: "Changed" })));
  assert.equal(ok.ok, true);
  assert.equal(present(record.head(ID), "the head").title, "Changed");
});

test("R1: the stale-base refusal fixture is promotion's real CAS_STALE answer, made by its code when it is called (K4993 (1))", () => {
  const stale = staleBaseRefusal();
  assert.equal(stale.ok, false);
  assert.deepEqual([stale.reason, stale.code, stale.check, typeof stale.translation, typeof stale.detail], ["CAS_STALE", "CAS_STALE", "C-33.21", "string", "string"]);
  assert.match(asText(stale.expected), /^[0-9a-f]{64}$/);
  assert.match(asText(stale.got), /^[0-9a-f]{64}$/);
  assert.notEqual(stale.expected, stale.got);
  /* two calls make two answers, not one stored literal */
  assert.notEqual(staleBaseRefusal(), stale);
});

test("R2: a refused promotion leaves the record exactly as it was; an accepted one commits every row in one transaction", () => {
  const { p, record, head } = held();
  /* A later module's check refuses AFTER promotion's own fences passed: nothing written, no id spent. */
  let calls = 0;
  p.registerStep("later", { check: (c) => (c.pkg.refuseMe ? { ok: false, reason: "LATER_SAYS_NO" } : null),
                            project: () => { calls++; record.db.prepare("INSERT INTO side VALUES (?,?)").run(`k${calls}`, "v"); return null; } });
  const before = record.dump();
  const r = p.promote({ ...revise(ID, head.bundleSha, infoDoc(ID, { title: "T2" })), refuseMe: true });
  assert.equal(r.reason, "LATER_SAYS_NO");
  assert.equal(record.dump(), before);
  /* A project creation refused inside the transaction spends no minted id. */
  const pc = p.promote({ base: null, snapKey: "p1", author: "member:ann", ownerMemberId: "ann", refuseMe: true,
    files: [{ path: "bundle.md", text: doc({ object_type: "project", title: "Sewer Fund", current_state: "forming",
      created: T0, last_updated: T0 }) }], meta: {} });
  assert.equal(pc.reason, "LATER_SAYS_NO");
  assert.equal(record.dump(), before);
  /* A projection that throws rolls back the commit too. */
  const env = makePromotion();
  env.p.registerStep("later", { project: () => { throw new Error("boom"); } });
  const b2 = env.record.dump();
  const t = env.p.promote(create(ID, infoDoc(ID)));
  assert.equal(t.ok, false);
  assert.equal(env.record.dump(), b2);
  /* Accepted: bundle row, live file, manifest entry and the later module's row, together. */
  const ok = p.promote(revise(ID, head.bundleSha, infoDoc(ID, { title: "T3" })));
  assert.equal(ok.ok, true);
  assert.equal(present(record.one("SELECT COUNT(*) AS n FROM manifest WHERE bundle_id=?", ID), "the row").n, 2);
  assert.equal(present(record.one("SELECT COUNT(*) AS n FROM side"), "the row").n, 1);
});

test("R3: one manifest entry per accepted promotion; a creation's base is the empty-string SHA and snapshots nothing; history is never rewritten", () => {
  const { p, record, head } = held();
  const m1 = present(record.manifestEntry(ID, "k1"), "the manifest entry");
  assert.equal(m1.base, EMPTY);
  assert.equal(m1.kind, "promotion");
  assert.equal(m1.author, "member:ann");
  assert.deepEqual(m1.files, [{ name: "bundle.md", sha256: head.bundleSha }]);
  assert.equal(present(record.one("SELECT COUNT(*) AS n FROM history"), "the row").n, 0);
  const text2 = infoDoc(ID, { title: "Second", last_updated: T1 });
  const r = p.promote({ ...revise(ID, head.bundleSha, text2), writer: "mechanical", operation: "sweep", replay: true });
  assert.equal(r.ok, true);
  const m2 = present(record.manifestEntry(ID, "k2"), "the manifest entry");
  assert.equal(m2.kind, "promotion-replay");
  assert.equal(m2.base, head.bundleSha);
  assert.equal(m2.writer, "mechanical");
  assert.equal(m2.operation, "sweep");
  assert.equal(m2.created, T1);
  const hist = record.rows("SELECT * FROM history WHERE bundle_id=? AND snap_key='k2'", ID);
  assert.equal(hist.length, 1);
  assert.equal(present(hist[0], "the history row").sha256, head.bundleSha);
  assert.deepEqual(record.manifestEntry(ID, "k1"), m1);
  assert.equal(liveText(record.readFile(ID, "bundle.md")), text2);
});

test("R4: a re-send under a held snap key is answered idempotent and writes nothing; anything else there is SNAP_KEY_TAKEN", () => {
  const { p, record, head } = held();
  const before = record.dump();
  const again = accepted(p.promote(create(ID, infoDoc(ID))));
  assert.deepEqual([again.ok, again.idempotent, again.wrote, again.bundleSha], [true, true, false, head.bundleSha]);
  assert.equal(record.dump(), before);
  const other = p.promote(create(ID, infoDoc(ID), { author: "member:bob" }));
  assert.equal(other.reason, "EXISTS");
  const r2 = p.promote(revise(ID, head.bundleSha, infoDoc(ID, { title: "Two" }), { snapKey: "k1" }));
  assert.equal(r2.reason, "SNAP_KEY_TAKEN");
  assert.equal(r2.check, "C-67.1");
  assert.equal(typeof r2.translation, "string");
  assert.equal(record.dump(), before);
});

test("R4: a file whose digest either side does not state makes the two different — the re-send is refused (a creation's, R1's EXISTS), never idempotent", () => {
  const { p, record } = held();
  const row = present(record.db.prepare("SELECT files_json FROM manifest WHERE bundle_id=? AND snap_key='k1'").get(ID), "the manifest row");
  /* The same row's files, as the double decodes them (`files_json`). */
  const entry = present(record.manifestEntry(ID, "k1"), "the manifest entry");
  for (const unstated of [undefined, null, ""]) {
    const files = entry.files.map((f) => (f.name === "bundle.md" ? { ...f, sha256: unstated } : f));
    record.db.prepare("UPDATE manifest SET files_json=? WHERE bundle_id=? AND snap_key='k1'").run(JSON.stringify(files), ID);
    const before = record.dump();
    const again = p.promote(create(ID, infoDoc(ID)));
    assert.equal(again.reason, "EXISTS", `held digest ${JSON.stringify(unstated)}`);
    assert.notEqual("idempotent" in again ? again.idempotent : undefined, true);
    assert.equal(record.dump(), before);
  }
  record.db.prepare("UPDATE manifest SET files_json=? WHERE bundle_id=? AND snap_key='k1'").run(present(row.files_json, "the held files_json"), ID);
  assert.equal(accepted(p.promote(create(ID, infoDoc(ID)))).idempotent, true, "restored, the same re-send is idempotent again");
});

test("R5: every stored digest and size is of the stored bytes; a supplied digest that differs is FILE_DIGEST_MISMATCH", () => {
  const { p, record } = makePromotion();
  const text = infoDoc(ID, { title: "Café — ünïcode" });
  const bad = p.promote(create(ID, text, { files: [{ path: "bundle.md", text, sha256: "f".repeat(64) }] }));
  assert.equal(bad.reason, "FILE_DIGEST_MISMATCH");
  assert.deepEqual(bad.paths, ["bundle.md"]);
  assert.equal(bad.check, "C-33.38");
  const blob = { path: "data/cap.pdf", blobSha: "A".repeat(64), sha256: "b".repeat(64), bytes: 9 };
  assert.equal(p.promote(create(ID, text, { files: [{ path: "bundle.md", text }, blob] })).reason, "FILE_DIGEST_MISMATCH");
  const ok = p.promote(create(ID, text, { files: [{ path: "bundle.md", text, sha256: sha(text).toUpperCase(), bytes: 3 },
                                                   { ...blob, sha256: undefined }] }));
  assert.equal(ok.ok, true, JSON.stringify(ok));
  const md = present(record.one("SELECT * FROM files WHERE path='bundle.md'"), "the row");
  assert.equal(md.sha256, sha(text));
  assert.equal(md.bytes, Buffer.byteLength(text, "utf8"));
  assert.equal(present(record.one("SELECT sha256 FROM files WHERE path='data/cap.pdf'"), "the row").sha256, "a".repeat(64));
});

test("R6: an inline file over the 1 MiB bound is OVERSIZE_INLINE, naming the path and its length", () => {
  const { p } = makePromotion();
  const big = "é".repeat(INLINE_MAX / 2 + 1);
  const r = p.promote(create(ID, infoDoc(ID), { files: [{ path: "bundle.md", text: infoDoc(ID) }, { path: "notes.txt", text: big }] }));
  assert.deepEqual([r.reason, r.path, r.bytes], ["OVERSIZE_INLINE", "notes.txt", Buffer.byteLength(big, "utf8")]);
  assert.equal(p.promote(create(ID, infoDoc(ID), { files: [{ path: "bundle.md", text: infoDoc(ID) },
    { path: "notes.txt", text: "x".repeat(INLINE_MAX) }] })).ok, true);
});

test("R48: INLINE_MAX is 1,048,576 bytes, the most one file may carry inline; a larger inline file, bundle.md or any other, at creation or revision, is OVERSIZE_INLINE naming its path and bytes", () => {
  assert.equal(INLINE_MAX, 1048576);
  const { p, record, head } = held();
  /** @param {string} text @param {number} n */
  const pad = (text, n) => text + "x".repeat(n - Buffer.byteLength(text, "utf8"));
  /* Exactly the bound is held; one byte more is refused, counted in UTF-8 bytes, not characters. */
  const at = p.promote(revise(ID, head.bundleSha, infoDoc(ID), { files: [{ path: "bundle.md", text: infoDoc(ID) },
    { path: "data/at.txt", text: "x".repeat(INLINE_MAX) }] }));
  assert.equal(at.ok, true, JSON.stringify(at));
  const before = record.dump();
  /** @type {[string, string][]} */
  const cases = [
    ["bundle.md", pad(infoDoc(ID, { title: "Big" }), INLINE_MAX + 1)],
    ["data/at.txt", "x".repeat(INLINE_MAX + 1)],
    ["data/at.txt", "é".repeat(INLINE_MAX / 2) + "x"],
  ];
  for (const [path, text] of cases) {
    const files = path === "bundle.md" ? [{ path, text }, { path: "data/at.txt", text: "x" }]
                                       : [{ path: "bundle.md", text: infoDoc(ID) }, { path, text }];
    const r = p.promote(revise(ID, at.bundleSha, "", { files, snapKey: `k-${path}-${text.length}` }));
    assert.deepEqual([r.ok, r.reason, r.path, r.bytes], [false, "OVERSIZE_INLINE", path, Buffer.byteLength(text, "utf8")]);
  }
  assert.equal(record.dump(), before);
  const fresh = makePromotion();
  const c = fresh.p.promote(create(ID, pad(infoDoc(ID), INLINE_MAX + 1)));
  assert.deepEqual([c.reason, c.path, c.bytes], ["OVERSIZE_INLINE", "bundle.md", INLINE_MAX + 1]);
});

test("R7: MALFORMED, NO_BUNDLE_MD, REFS_IN_PAYLOAD, BASIS_IN_PAYLOAD and FILES_DROPPED", () => {
  const { p, record, head } = held();
  assert.equal(p.promote({ base: null, snapKey: "x", files: [], meta: {} }).reason, "MALFORMED");
  assert.equal(p.promote({ bundleId: ID, base: null, snapKey: "x", meta: {} }).reason, "MALFORMED");
  assert.equal(p.promote({ bundleId: ID, base: null, snapKey: "x", files: [] }).reason, "MALFORMED");
  assert.equal(p.promote({ ...create("INFO-2026-0002", infoDoc("INFO-2026-0002")), refs: [{ target: ID }] }).reason, "REFS_IN_PAYLOAD");
  assert.equal(p.promote({ ...create("INFO-2026-0002", infoDoc("INFO-2026-0002")), basis: [{ target: ID }] }).reason, "BASIS_IN_PAYLOAD");
  assert.equal(p.promote(create("INFO-2026-0002", "x", { files: [{ path: "notes.txt", text: "x" }] })).reason, "NO_BUNDLE_MD");
  const withNote = p.promote(revise(ID, head.bundleSha, infoDoc(ID), { files: [{ path: "bundle.md", text: infoDoc(ID) }, { path: "n.txt", text: "n" }] }));
  assert.equal(withNote.ok, true);
  const dropped = p.promote(revise(ID, withNote.bundleSha, infoDoc(ID, { title: "Z" }), { snapKey: "k3" }));
  assert.deepEqual([dropped.reason, dropped.paths], ["FILES_DROPPED", ["n.txt"]]);
  assert.equal(p.promote(revise(ID, withNote.bundleSha, infoDoc(ID, { title: "Z" }), { snapKey: "k3", drop: ["n.txt"] })).ok, true);
  assert.deepEqual(record.livePaths(ID), ["bundle.md"]);
});

test("R8: a mechanical promotion names a declared operation, and the manifest records writer and operation", () => {
  const { p, record } = makePromotion();
  const r = p.promote({ ...create(ID, infoDoc(ID)), writer: "mechanical", operation: "invent" });
  assert.equal(r.reason, "UNDECLARED_OPERATION");
  assert.equal(r.got, "invent");
  assert.equal(p.promote({ ...create(ID, infoDoc(ID)), writer: "mechanical" }).reason, "UNDECLARED_OPERATION");
  assert.equal(p.promote({ ...create(ID, infoDoc(ID)), writer: "mechanical", operation: "monitor-tick" }).ok, true);
  const m = present(record.manifestEntry(ID, "k1"), "the manifest entry");
  assert.deepEqual([m.writer, m.operation], ["mechanical", "monitor-tick"]);
});

test("R9: the document is the record's word on itself; a contradicting envelope is refused by name; replay is exempt from the refusal only", () => {
  const { p, record } = makePromotion();
  /** @param {Record<string, unknown>} meta */
  const t = (meta) => p.promote(create(ID, infoDoc(ID), { meta }));
  assert.equal(t({ object_type: "action" }).reason, "ENVELOPE_TYPE_DISAGREES");
  assert.equal(t({ object_type: "action" }).check, "C-86.1");
  assert.equal(t({ title: "Another" }).reason, "ENVELOPE_TITLE_DISAGREES");
  assert.equal(t({ current_state: "verified" }).reason, "ENVELOPE_STATE_DISAGREES");
  assert.equal(t({ prior_state: "collected" }).reason, "ENVELOPE_STATE_DISAGREES");
  assert.equal(t({ title: "  A   report " }).ok, true);
  const env2 = makePromotion();
  const rp = env2.p.promote({ ...create(ID, infoDoc(ID)), meta: { object_type: "action", title: "Other" }, replay: true });
  assert.equal(rp.ok, true);
  const h = present(env2.record.head(ID), "the head");
  assert.deepEqual([h.type, h.title, h.currentState], ["information", "A report", "collected"]);
  /* The envelope is used where the document states nothing. */
  const env3 = makePromotion();
  const bare = doc({ id: ID, created: T0, last_updated: T0 });
  assert.equal(env3.p.promote(create(ID, bare, { meta: { object_type: "information", title: "From meta", current_state: "collected" } })).ok, true);
  assert.deepEqual([present(env3.record.head(ID), "the head").type, present(env3.record.head(ID), "the head").title], ["information", "From meta"]);
  void record;
});

test("R10: a non-replay revision stating another type is REVISION_RETYPES_BUNDLE, naming both", () => {
  const { p, head } = held();
  const r = p.promote(revise(ID, head.bundleSha, infoDoc(ID, { object_type: "bias" })));
  assert.deepEqual([r.reason, r.head_type, r.revision_type, r.check], ["REVISION_RETYPES_BUNDLE", "information", "bias", "C-86.2"]);
});

test("R11: missing fields are refused by name or carried forward and said so; the request's own names are required", () => {
  const { p, record, head } = held();
  const bare = doc({ id: ID });
  const c = p.promote(create("INFO-2026-0009", doc({ id: "INFO-2026-0009", created: T0, last_updated: T0, current_state: "collected" })));
  assert.deepEqual([c.reason, c.check], ["PROMOTED_TYPE_UNSTATED", "C-86.5"]);
  const f = p.promote(create("INFO-2026-0009", doc({ id: "INFO-2026-0009", object_type: "information" })));
  assert.deepEqual([f.reason, f.fields], ["PROMOTED_FIELD_UNSTATED", ["current_state", "created", "last_updated"]]);
  const rev = wrote(p.promote(revise(ID, head.bundleSha, bare)));
  assert.equal(rev.ok, true, JSON.stringify(rev));
  assert.equal(present(rev.type_carried, "type_carried").object_type, "information");
  assert.deepEqual(present(rev.fields_carried, "fields_carried").fields, { current_state: "collected", created: T0, last_updated: T0 });
  assert.deepEqual([present(record.head(ID), "the head").type, present(record.head(ID), "the head").currentState], ["information", "collected"]);
  const base = { bundleId: "INFO-2026-0010", base: null, author: "a", meta: {} };
  const md = { path: "bundle.md", text: infoDoc("INFO-2026-0010") };
  assert.equal(p.promote({ ...base, files: [md] }).reason, "PROMOTE_SNAP_KEY_UNSTATED");
  assert.equal(p.promote({ ...base, snapKey: "  ", files: [md] }).reason, "PROMOTE_SNAP_KEY_UNSTATED");
  assert.deepEqual(p.promote({ ...base, snapKey: "s", files: [md, null, { text: "x" }] }).entries, [1, 2]);
  assert.equal(p.promote({ ...base, snapKey: "s", files: [md, { path: "a.txt" }] }).reason, "PROMOTED_FILE_CONTENT_UNSTATED");
  assert.equal(p.promote({ ...base, snapKey: "s", files: [md, { path: "a.bin", blobSha: "a".repeat(64) }] }).reason, "PROMOTED_FILE_BYTES_UNSTATED");
  assert.equal(p.promote({ ...base, snapKey: "s", files: [md, { path: "a.bin", blobSha: "a".repeat(64), bytes: -1 }] }).reason, "PROMOTED_FILE_BYTES_UNSTATED");
});

test("R12: created and last_updated come from the document; a disagreeing envelope and a redated revision are refused by name; a replay is exempt from the envelope refusal, not from the derivation", () => {
  const { p, record, head } = held();
  const d = p.promote(create("INFO-2026-0003", infoDoc("INFO-2026-0003"), { meta: { created: T1 } }));
  assert.deepEqual([d.reason, d.field, d.check], ["ENVELOPE_DATES_DISAGREE", "created", "C-86.7"]);
  assert.equal(p.promote(create("INFO-2026-0003", infoDoc("INFO-2026-0003"), { meta: { last_updated: "2026-07-01T00:00:00.000Z" } })).ok, true);
  const r = p.promote(revise(ID, head.bundleSha, infoDoc(ID, { created: "2020-01-01T00:00:00Z" })));
  assert.deepEqual([r.reason, r.check], ["REVISION_REDATES_CREATION", "C-86.9"]);
  const ok = p.promote(revise(ID, head.bundleSha, infoDoc(ID, { last_updated: T1 })));
  assert.equal(ok.ok, true);
  assert.deepEqual([present(record.head(ID), "the head").created, present(record.head(ID), "the head").lastUpdated], [T0, T1]);
  assert.equal(present(record.manifestEntry(ID, "k2"), "the manifest entry").created, T1);
  /* A replay is exempt from the refusal, as from R9's (K2439), and not from the derivation: the document's dates hold. */
  const rp = p.promote({ ...create("INFO-2026-0004", infoDoc("INFO-2026-0004")), meta: { created: T1, last_updated: T1 }, replay: true });
  assert.equal(rp.ok, true, JSON.stringify(rp));
  assert.deepEqual([present(record.head("INFO-2026-0004"), "the head").created, present(record.head("INFO-2026-0004"), "the head").lastUpdated], [T0, T0]);
});

test("R13: a creation takes the recorded producing group; with none, the document's or envelope's; a revision may not regroup", () => {
  const env = makePromotion({ group: "harbor-group" });
  const r = env.p.promote(create(ID, infoDoc(ID, { group: "someone-else" })));
  assert.equal(r.ok, true);
  assert.equal(present(env.record.head(ID), "the head").groupId, "harbor-group");
  assert.match(liveText(env.record.readFile(ID, "bundle.md")), /^group: harbor-group$/m);
  const rg = env.p.promote(revise(ID, r.bundleSha, liveText(env.record.readFile(ID, "bundle.md")).replace("group: harbor-group", "group: other")));
  assert.deepEqual([rg.reason, rg.check], ["REVISION_REGROUPS_BUNDLE", "C-86.14"]);
  const none = makePromotion({ group: null });
  const g = none.p.promote(create(ID, infoDoc(ID, { group: undefined })));
  assert.deepEqual([g.reason, g.check], ["GROUP_UNDETERMINED", "C-64.1"]);
  assert.equal(none.p.promote(create(ID, infoDoc(ID, { group: undefined }), { meta: { group: "meta-group" } })).ok, true);
  assert.equal(present(none.record.head(ID), "the head").groupId, "meta-group");
  const replay = makePromotion({ group: "harbor-group" });
  assert.equal(replay.p.promote({ ...create(ID, infoDoc(ID, { group: "past-group" })), replay: true }).ok, true);
  assert.equal(present(replay.record.head(ID), "the head").groupId, "past-group");
});

test("R14: a non-replay promotion whose document's id differs from its bundle is refused by name (C-1.1)", () => {
  const { p, head } = held();
  const c = p.promote(create("INFO-2026-0005", infoDoc("INFO-2026-0006")));
  assert.deepEqual([c.reason, c.check], ["BUNDLE_ID_DISAGREES", "C-1.1"]);
  assert.equal(p.promote(revise(ID, head.bundleSha, infoDoc("INFO-2026-0007"))).reason, "BUNDLE_ID_DISAGREES");
  assert.equal(p.promote({ ...create("INFO-2026-0005", infoDoc("INFO-2026-0006")), replay: true }).ok, true);
});

test("R15: a state move along an undeclared edge is refused (BIAS_ILLEGAL_TRANSITION for bias, else STATE_MOVE_UNDECLARED); every declared edge passes; replay is not exempt", () => {
  /* Every type a record can hold: the table's legacy names (focus, problem) are inquiries (normalizeType). */
  const types = [...new Set(Object.keys(STATES).map(normalizeType))];
  assert.ok(types.length >= 5, `the declared types: ${types}`);
  for (const type of types) {
    const vocab = vocabFor(STATES, type);
    assert.ok(vocab, `${type} has a declared state table`);
    const edges = vocab.edges;
    const states = Object.keys(edges);
    for (const from of states) for (const to of states) {
      if (from === to) continue;
      const env = makePromotion();
      /* The catalogue's own id prefixes (its OBJECT_TYPES), so every type it admits is driven; the last prefix a
         type has is its current one (`INQ` for an inquiry, after the legacy `PROB` and `FOCUS`). */
      const prefix = Object.entries(OBJECT_TYPES).filter(([, t]) => t === type).map(([x]) => x).pop();
      assert.ok(prefix, `an id prefix for ${type}`);
      const proj = type === "project";
      /** @param {string} s @param {string} [id] */
      const d = (s, id) => doc({ id, object_type: type, title: "Same name", current_state: s, created: T0, last_updated: T0, group: "test-group" });
      /* A project is created forming or closed only (R56); a stored legacy stage (`investigating`, `matured`) is a
         project written before the stage was computed, so the double's row and file are set to it after a creation. */
      const legacy = proj && from !== "forming" && from !== "closed";
      const a = proj ? env.p.promote({ ...create(undefined, d(legacy ? "forming" : from)), replay: true, ownerMemberId: "ann" })
                     : env.p.promote({ ...create(`${prefix}-2026-0001`, d(from, `${prefix}-2026-0001`)), replay: true });
      assert.equal(a.ok, true, JSON.stringify(a));
      const id = a.bundleId;
      if (legacy) {
        env.record.db.prepare("UPDATE bundles SET current_state=? WHERE bundle_id=?").run(from, id);
        env.record.db.prepare("UPDATE files SET content=replace(content, 'current_state: forming', ?) WHERE bundle_id=? AND path='bundle.md'")
          .run(`current_state: ${from}`, id);
      }
      /** @param {string} s */
      const d2 = (s) => liveText(env.record.readFile(id, "bundle.md")).replace(`current_state: ${from}`, `current_state: ${s}`);
      const r = env.p.promote({ ...revise(id, a.bundleSha, d2(to)), replay: true, actorMemberId: "ann" });
      const legal = edges[from].includes(to);
      if (legal) assert.equal(r.ok, true, `${type} ${from} -> ${to}: ${JSON.stringify(r)}`);
      else {
        assert.equal(r.reason, type === "bias" ? "BIAS_ILLEGAL_TRANSITION" : "STATE_MOVE_UNDECLARED", `${type} ${from} -> ${to}`);
        assert.deepEqual(r.legal_from, edges[from]);
      }
    }
  }
  const { p, head } = held();
  assert.equal(p.promote(revise(ID, head.bundleSha, infoDoc(ID, { title: "amended" }))).ok, true);
});

test("R16: a move into retired while a live edge cites the item is CITED, naming every citing id; an edit of a retired item is not asked", () => {
  const env = makePromotion({ citedBy: { [ID]: ["INQ-2026-0001", "INQ-2026-0002"] } });
  const a = env.p.promote(create(ID, infoDoc(ID, { current_state: "verified" })));
  const r = env.p.promote(revise(ID, accepted(a).bundleSha, infoDoc(ID, { current_state: "retired" })));
  assert.equal(r.reason, "CITED");
  assert.deepEqual(r.offenders, [{ id: ID, citedBy: ["INQ-2026-0001", "INQ-2026-0002"] }]);
  const free = makePromotion();
  const b = free.p.promote(create(ID, infoDoc(ID, { current_state: "verified" })));
  const c = free.p.promote(revise(ID, accepted(b).bundleSha, infoDoc(ID, { current_state: "retired" })));
  assert.equal(c.ok, true);
  const cited = makePromotion({ citedBy: { [ID]: ["INQ-2026-0001"] } });
  const d = cited.p.promote({ ...create(ID, infoDoc(ID, { current_state: "retired" })), replay: true });
  assert.equal(d.reason, "CITED");
  /* PROMOTION #45 (T47-10): the title's second half, driven. An item already retired, cited since, is edited without
     the question: the fence asks a MOVE into retired only. Its control above: the same citation refuses the move. */
  /** @type {Record<string, string[]>} */
  const later = {};
  const was = makePromotion({ citedBy: later });
  const e = was.p.promote(create(ID, infoDoc(ID, { current_state: "verified" })));
  const f = was.p.promote(revise(ID, accepted(e).bundleSha, infoDoc(ID, { current_state: "retired" })));
  assert.equal(f.ok, true);
  later[ID] = ["INQ-2026-0001"];
  const g = was.p.promote(revise(ID, f.bundleSha, infoDoc(ID, { current_state: "retired", title: "retired, amended" }), { snapKey: "k3" }));
  assert.equal(g.ok, true, JSON.stringify(g));
});

test("R17: readability is judged first: no bundle.md, a blob-held one or no front matter gets the same refusal whatever the type", () => {
  for (const type of Object.keys(STATES)) {
    /* The head is a bundle of `type` (PROMOTION #43: the head itself varies, not only the request's meta). */
    const { p } = makePromotion();
    const state = type === "project" ? "forming" : Object.keys(vocabFor(STATES, type)?.edges || {})[0] ?? "open";
    /** @type {Record<string, unknown>} */
    const fields = { object_type: type, title: `A ${type}`, current_state: state, prior_state: null, created: T0,
                     last_updated: T0, group: "test-group" };
    /* A project's id is minted (R19); every other type is filed under the id it states. */
    const head = type === "project"
      ? p.promote({ base: null, snapKey: "k1", author: "member:ann", meta: {}, files: [{ path: "bundle.md", text: doc(fields) }] })
      : p.promote(create(`X-2026-${type}`, doc({ id: `X-2026-${type}`, ...fields })));
    assert.equal(head.ok, true, `${type}: ${JSON.stringify(head)}`);
    const ID = head.bundleId;
    assert.equal(p.promote(revise(ID, head.bundleSha, "", { files: [] })).reason, "NO_BUNDLE_MD");
    assert.equal(p.promote(revise(ID, head.bundleSha, "", { files: [{ path: "n.txt", text: "x" }] })).reason, "NO_BUNDLE_MD");
    const blob = p.promote(revise(ID, head.bundleSha, "", { files: [{ path: "bundle.md", blobSha: "a".repeat(64), bytes: 3 }],
      meta: { object_type: type } }));
    assert.deepEqual([blob.reason, blob.why], ["BUNDLE_MD_UNREADABLE", "blob"]);
    const nofm = p.promote(revise(ID, head.bundleSha, "no front matter here", { meta: { object_type: type } }));
    assert.deepEqual([nofm.reason, nofm.why], ["BUNDLE_MD_UNREADABLE", "front_matter"]);
    /* Readability comes before the compare-and-swap reads the head. */
    assert.equal(p.promote(revise(ID, "0".repeat(64), "no front matter")).reason, "BUNDLE_MD_UNREADABLE");
  }
});

test("R19: projects — the plane mints the id, titles are unique ignoring case and spacing, owners alone (de)activate, joined actors revise", () => {
  const { p, record, membership } = makePromotion();
  /** @param {string} title @param {string} [state] @param {Record<string, unknown>} [extra] */
  const pd = (title, state = "forming", extra = {}) => doc({ object_type: "project", title, current_state: state,
    created: T0, last_updated: T0, ...extra });
  /** @param {string} title @param {Record<string, unknown>} [extra] */
  const mk = (title, extra = {}) => ({ base: null, snapKey: "p1", author: "member:ann", ownerMemberId: "ann",
    files: [{ path: "bundle.md", text: pd(title) }], meta: {}, ...extra });
  assert.equal(p.promote({ ...mk("Sewer Fund"), bundleId: "PROJ-2026-0001-x" }).reason, "PROJECT_ID_SUPPLIED");
  assert.equal(p.promote({ ...mk("x"), bundleId: "PROJ-2026-0001-x", meta: { object_type: "information" } }).reason, "PROJECT_ID_SUPPLIED");
  assert.equal(p.promote({ ...mk("x"), files: [{ path: "bundle.md", text: "no fm" }], meta: { object_type: "project" } }).reason, "PROJECT_DOCUMENT_UNREADABLE");
  assert.equal(p.promote({ ...mk("x"), files: [{ path: "bundle.md", text: pd("x", "forming", { id: "PROJ-1" }) }] }).reason, "PROJECT_ID_IN_BYTES");
  const r = p.promote(mk("Sewer Fund", { visibility: "discoverable" }));
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.match(r.bundleId, /^PROJ-2026-\d{4}-sewer-fund$/);
  const text = liveText(record.readFile(r.bundleId, "bundle.md"));
  assert.match(text, new RegExp(`^id: ${r.bundleId}$`, "m"));
  assert.equal(r.bundleSha, sha(text));
  assert.equal(r.owner, "ann");
  assert.equal(r.visibility, "discoverable");
  assert.deepEqual(membership.created, [{ projectId: r.bundleId, ownerId: "ann", visibility: "discoverable", by: "ann" }]);
  const clash = p.promote(mk("  sewer   FUND "));
  assert.equal(clash.reason, "NAME_TAKEN");
  assert.doesNotMatch(JSON.stringify(clash), /PROJ-|Sewer Fund/);
  assert.equal(projectNameKey("  sewer   FUND "), projectNameKey("Sewer Fund"));
  assert.equal(p.promote(mk("x", { visibility: "loud" })).reason, "PROJECT_VISIBILITY_UNKNOWN_SETTING");
  assert.equal(p.promote(mk("Other", { visibility: "discoverable", ownerMemberId: undefined })).reason, "PROJECT_VISIBILITY_NO_OWNER");
  assert.equal(p.promote({ ...create(ID, infoDoc(ID)), visibility: "hidden" }).reason, "PROJECT_VISIBILITY_NOT_A_CREATION");
  const cur = text;
  const close = cur.replace("current_state: forming", "current_state: closed") + "";
  const withReason = close.replace(/^---\n/, "---\nclosed_reason: abandoned\n");
  /** @param {string | undefined} who @param {string} t @param {Record<string, unknown>} [extra] */
  const rv = (who, t, extra = {}) => p.promote({ bundleId: r.bundleId, base: present(record.head(r.bundleId), "the head").bundleSha, snapKey: `s${Math.random()}`,
    author: who ? `member:${who}` : "token:x", actorIdentity: who ? `member:${who}` : null, actorViewer: who ? `member:${who}` : null,
    actorMemberId: who, files: [{ path: "bundle.md", text: t }], meta: {}, ...extra });
  membership.joined.set(r.bundleId, ["bob"]);
  /* The declared project moves are to `closed` and, from `closed`, to `forming` (record-grammar R35, K904): deactivating
     (closing as abandoned) and reactivating (closed -> forming) are an owner's; any other revision a joined actor's. */
  const edited = cur.replace("## Session Log", "## Session Log\n\nA joined participant's edit.");
  assert.equal(rv("bob", withReason).reason, "NOT_THE_OWNER");
  assert.equal(rv("carl", edited).reason, "PROJECT_ACT_NOT_A_PARTICIPANT");
  assert.equal(rv("bob", edited).ok, true);
  /* The hand-written stage is no move (R56): a joined participant writing `investigating` is refused, owner or not. */
  for (const who of ["bob", "ann"]) {
    const up = rv(who, cur.replace("current_state: forming", "current_state: investigating"));
    assert.deepEqual([up.reason, up.from, up.to, up.legal_from], ["STATE_MOVE_UNDECLARED", "forming", "investigating", ["closed"]], who);
  }
  assert.equal(rv("ann", withReason).ok, true);
  assert.equal(rv("bob", withReason.replace("current_state: closed", "current_state: forming")).reason, "NOT_THE_OWNER");
  const back = rv("ann", withReason.replace("current_state: closed", "current_state: investigating"));
  assert.deepEqual([back.reason, back.legal_from], ["STATE_MOVE_UNDECLARED", ["forming"]]);
  assert.equal(rv("ann", withReason.replace("current_state: closed", "current_state: forming")).ok, true);
  assert.equal(present(record.head(r.bundleId), "the head").currentState, "forming");
  const machine = makePromotion();
  const m = accepted(machine.p.promote({ ...mk("Machine made"), ownerMemberId: undefined, author: "token:ai" }));
  assert.deepEqual([m.ok, m.owner, m.visibility], [true, null, "hidden"]);
  assert.deepEqual(machine.membership.created, []);
});

test("R19: when no free project id can be drawn, the creation is refused MINT_EXHAUSTED through record-core's mintExhausted (its R62), and nothing is written", () => {
  const { p, record, membership } = makePromotion();
  /** @type {string[]} */
  const drawn = [];
  record.mintOpaqueId = (prefix, ...rest) => { drawn.push(prefix); return null; };
  const before = record.dump();
  const r = p.promote({ base: null, snapKey: "p1", author: "member:ann", ownerMemberId: "ann", visibility: "discoverable", meta: {},
    files: [{ path: "bundle.md", text: doc({ object_type: "project", title: "Sewer Fund", current_state: "forming", created: T0, last_updated: T0 }) }] });
  /* The answer is record-core's own, byte for byte: code, row C-59.6, translation, the prefix asked and its sentence. */
  assert.deepEqual(r, mintExhausted("PROJ"));
  assert.deepEqual([r.reason, r.code, r.check, r.prefix], ["MINT_EXHAUSTED", "MINT_EXHAUSTED", "C-59.6", "PROJ"]);
  assert.deepEqual(drawn, ["PROJ"]);
  assert.equal(record.dump(), before);
  assert.deepEqual(membership.created, []);
  /* A fork mints the same way, and answers the same. */
  record.mintOpaqueId = () => "PROJ-2026-0001-origin";
  const o = p.promote({ base: null, snapKey: "o1", author: "member:ann", ownerMemberId: "ann", meta: {},
    files: [{ path: "bundle.md", text: doc({ object_type: "project", title: "Origin", current_state: "forming", created: T0, last_updated: T0 }) }] });
  assert.equal(o.ok, true, JSON.stringify(o));
  record.mintOpaqueId = () => null;
  const f = p.forkProject({ projectId: o.bundleId, title: "Fork", by: "ann" });
  assert.deepEqual(f, mintExhausted("PROJ"));
});

test("R56: a project's stage is computed — a creation stating any current_state but forming or closed is PROJECT_STAGE_COMPUTED (C-86.15), replay included, nothing written; a stored investigating or matured left where it stands is accepted", () => {
  const { p, record, membership } = makePromotion();
  /** @param {string} title @param {string | undefined} state @param {Record<string, unknown>} [extra] */
  const pd = (title, state, extra = {}) => doc({ object_type: "project", title, current_state: state, created: T0, last_updated: T0, ...extra });
  /** @param {string} title @param {string} text @param {Record<string, unknown>} [extra] */
  const mk = (title, text, extra = {}) => ({ base: null, snapKey: `c-${title}`, author: "member:ann", ownerMemberId: "ann", meta: {},
    files: [{ path: "bundle.md", text }], ...extra });
  const row = PROMOTION_CHECKS.PROJECT_STAGE_COMPUTED;
  assert.deepEqual([row.check, row.where], ["C-86.15", "src/promotion/index.mjs #promote > is-project-stage-computed"]);
  const before = record.dump();
  /* Every other state, stated by the document or (the document stating none) by the envelope, replay or not. */
  /** @type {[string, PromoteAnswer][]} */
  const refused = [];
  for (const state of ["investigating", "matured", "open", "nonsense"]) {
    refused.push([state, p.promote(mk(`By doc ${state}`, pd(`By doc ${state}`, state)))]);
    refused.push([state, p.promote(mk(`Replayed ${state}`, pd(`Replayed ${state}`, state), { replay: true }))]);
    refused.push([state, p.promote(mk(`By meta ${state}`, pd(`By meta ${state}`, undefined), { meta: { current_state: state } }))]);
  }
  for (const [state, r] of refused) {
    assert.deepEqual([r.ok, r.reason, r.code, r.check, r.translation, r.current_state, r.legal],
                     [false, "PROJECT_STAGE_COMPUTED", "PROJECT_STAGE_COMPUTED", row.check, row.translation, state, ["forming", "closed"]], state);
    assert.doesNotMatch(JSON.stringify(r), /PROJ-/, "no id is minted or echoed");
  }
  assert.equal(record.dump(), before, "nothing written, no id spent");
  assert.deepEqual(membership.created, []);
  /* forming and closed are created, the document's word or the envelope's. */
  const f = p.promote(mk("Formed", pd("Formed", "forming")));
  const c = p.promote(mk("Closed", pd("Closed", "closed", { closed_reason: "abandoned" })));
  const m = p.promote(mk("Meta formed", pd("Meta formed", undefined), { meta: { current_state: "forming" } }));
  assert.deepEqual([f.ok, c.ok, m.ok], [true, true, true], JSON.stringify([f, c, m]));
  assert.deepEqual([f, c, m].map((x) => present(record.head(accepted(x).bundleId), "the head").currentState), ["forming", "closed", "forming"]);
  /* Only a project's creation is asked: another type's states are its own table's. */
  assert.equal(p.promote(create(ID, infoDoc(ID, { current_state: "verified" }))).ok, true);
  /* A project stored at a legacy stage (written before the stage was computed): a revision that leaves it there is no
     move, and is accepted, stated or carried; its moves are the table's, to closed only. */
  for (const legacy of ["investigating", "matured"]) {
    const env = makePromotion();
    const made = env.p.promote(mk("Old", pd("Old", "forming")));
    const id = accepted(made).bundleId;
    const text = liveText(env.record.readFile(id, "bundle.md")).replace("current_state: forming", `current_state: ${legacy}`);
    env.record.db.prepare("UPDATE bundles SET current_state=? WHERE bundle_id=?").run(legacy, id);
    const at = () => present(env.record.head(id), "the head").bundleSha;
    /** @param {string} t @param {string} k */
    const rv = (t, k) => env.p.promote({ bundleId: id, base: at(), snapKey: k, author: "member:ann", actorMemberId: "ann", meta: {},
                                         files: [{ path: "bundle.md", text: t }] });
    const stays = rv(text.replace("## Session Log", "## Session Log\n\nedited"), "e1");
    assert.equal(stays.ok, true, JSON.stringify(stays));
    assert.equal(present(env.record.head(id), "the head").currentState, legacy);
    const carried = rv(text.replace(`current_state: ${legacy}\n`, ""), "e2");
    assert.deepEqual([carried.ok, wrote(carried).fields_carried?.fields?.current_state], [true, legacy], JSON.stringify(carried));
    const other = legacy === "investigating" ? "matured" : "investigating";
    const moved = rv(text.replace(`current_state: ${legacy}`, `current_state: ${other}`), "e3");
    assert.deepEqual([moved.reason, moved.from, moved.legal_from], ["STATE_MOVE_UNDECLARED", legacy, ["closed"]]);
    assert.equal(rv(text.replace(`current_state: ${legacy}`, "current_state: forming"), "e4").reason, "STATE_MOVE_UNDECLARED");
    assert.equal(rv(text.replace(`current_state: ${legacy}`, "current_state: closed"), "e5").ok, true);
    /* A fork of it starts forming, a creation like any other. */
    env.membership.joined.set(id, ["bob"]);
    const fk = env.p.forkProject({ projectId: id, title: "Old, forked", by: "bob" });
    assert.equal(fk.ok, true, JSON.stringify(fk));
    assert.equal(present(env.record.head(fk.newId), "the head").currentState, "forming");
  }
});

test("R20: a revision of a bundle the stamped actor may not see answers exactly as ABSENT, before anything that reads the head", () => {
  const { p, record, membership, head } = held();
  membership.hidden.add(ID);
  const absent = p.promote(revise("INFO-2026-0404", "f".repeat(64), infoDoc("INFO-2026-0404"), { actorIdentity: "member:eve", actorViewer: "member:eve" }));
  const hidden = p.promote(revise(ID, "f".repeat(64), infoDoc(ID), { actorIdentity: "member:eve", actorViewer: "member:eve" }));
  assert.deepEqual(hidden, absent);
  /* Not CAS_STALE even though the base is stale, and not SNAP_KEY_TAKEN at a held key. */
  assert.deepEqual(p.promote(revise(ID, head.bundleSha, infoDoc(ID), { snapKey: "k1", actorIdentity: "member:eve", actorViewer: null })), absent);
  membership.discoverable.add(ID);
  const ex = p.promote(revise(ID, head.bundleSha, infoDoc(ID), { actorIdentity: "member:eve", actorViewer: "member:eve" }));
  assert.equal(ex.reason, "PROJECT_SEEN_NOT_A_PARTICIPANT");
  assert.deepEqual([ex.project, ex.name], [ID, "A report"]);
  /* C-70.1 is minted once, by membership (R77): the answer is membership's own, byte for byte. */
  assert.deepEqual(ex, membership.existenceAct(ID, "member:eve"));
  assert.equal(ex.check, "C-70.1");
  /* An internal write (no stamped identity) is not a caller. */
  assert.equal(p.promote(revise(ID, head.bundleSha, infoDoc(ID, { title: "x" }))).ok, true);
  void record;
});

test("promote, Errors: every refusal names a reason, carrying its catalogue row where one exists; NO_BODY; never throws for any JSON package", () => {
  const { p } = makePromotion();
  for (const pkg of [undefined, null, 7, "x", [], {}, { files: "x" }, { bundleId: 5, base: null, snapKey: "k", files: [], meta: {} },
                     { bundleId: ID, base: null, snapKey: {}, files: [1], meta: 3 }, { bundleId: ID, base: null, snapKey: "k", files: [{ path: "bundle.md", text: 5 }], meta: {} }]) {
    const r = p.promote(pkg);
    assert.equal(r.ok, false);
    assert.equal(typeof r.reason, "string");
  }
  assert.equal(p.promote(undefined).reason, "NO_BODY");
  const { p: q, head } = held();
  const stale = q.promote(revise(ID, "a".repeat(64), infoDoc(ID)));
  assert.deepEqual([stale.code, stale.check, typeof stale.translation], ["CAS_STALE", "C-33.21", "string"]);
  assert.equal(q.promote(revise(ID, head.bundleSha, infoDoc(ID), { snapKey: "k1" })).check, "C-67.1");
  /* R1's other two answers carry their rows: EXISTS (C-96.4, the row memberAdd shares) and ABSENT (C-33.49). */
  const exists = q.promote(create(ID, infoDoc(ID), { snapKey: "k9" }));
  assert.deepEqual([exists.reason, exists.code, exists.check, exists.translation],
                   ["EXISTS", "EXISTS", CUSTODIAL_CHECKS.EXISTS.check, CUSTODIAL_CHECKS.EXISTS.translation]);
  const absent = q.promote(revise("INFO-2026-0404", "f".repeat(64), infoDoc("INFO-2026-0404")));
  assert.deepEqual([absent.reason, absent.code, absent.check, absent.translation],
                   ["ABSENT", "ABSENT", P.PROMOTION_ROW_CHECKS.ABSENT.check, P.PROMOTION_ROW_CHECKS.ABSENT.translation]);
  /* Every refusal this door answers with a code a row table holds (this module's own, or membership's whose rows it
     answers with) carries that row's check and translation. */
  /** @type {Map<string, {check: string, translation: string}>} */
  const rows = new Map();
  for (const table of [...Object.values(MEMBERSHIP), ...Object.values(P)])
    if (table && typeof table === "object" && !Array.isArray(table))
      for (const [code, row] of Object.entries(table))
        if (row && typeof row === "object" && typeof row.check === "string" && typeof row.translation === "string")
          rows.set(code, row);
  const answers = [stale, exists, absent, q.promote(revise(ID, head.bundleSha, infoDoc(ID), { snapKey: "k1" })),
    q.promote(revise(ID, head.bundleSha, infoDoc(ID, { title: "Z" }), { snapKey: "k3", files: [] })),
    q.promote({ ...create("INFO-2026-0002", infoDoc("INFO-2026-0002")), files: [{ path: "bundle.md", text: infoDoc("INFO-2026-0002"), sha256: "f".repeat(64) }] }),
    q.promote({ ...create("INFO-2026-0002", infoDoc("INFO-2026-0002")), meta: { object_type: "action" } }),
    q.promote({ ...create("INFO-2026-0002", infoDoc("INFO-2026-0002")), meta: { title: "Other" } }),
    q.promote({ ...create("INFO-2026-0002", infoDoc("INFO-2026-0002")), meta: { current_state: "verified" } }),
    q.promote(revise(ID, head.bundleSha, infoDoc(ID, { object_type: "bias" }))),
    q.promote({ ...create("INFO-2026-0002", infoDoc("INFO-2026-0002")), visibility: "hidden" })];
  /** @type {Set<string>} */
  const seen = new Set();
  for (const r of answers) {
    assert.equal(r.ok, false, JSON.stringify(r));
    if (typeof r.reason !== "string") continue;
    const row = rows.get(r.reason);
    if (!row) continue;
    seen.add(r.reason);
    assert.deepEqual([r.code, r.check, r.translation], [r.reason, row.check, row.translation], r.reason);
  }
  assert.ok(seen.size >= 8, `answers carrying a row: ${[...seen]}`);
});

test("promote, Errors (N118): every row of this module's own refusals carries its check, translation and the `where` naming the region of promote that mints it (N118)", () => {
  const rows = Object.entries(PROMOTION_CHECKS);
  assert.equal(rows.length, 14);
  /** @type {Set<string>} */
  const checks = new Set();
  for (const [code, row] of rows) {
    assert.match(code, /^[A-Z_]+$/);
    assert.match(row.check, /^C-\d+\.\d+$/, code);
    assert.ok(typeof row.translation === "string" && row.translation.length > 40, code);
    assert.match(row.where, /^src\/promotion\/index\.mjs #promote > is-[a-z-]+$/, code);
    checks.add(row.check);
  }
  assert.equal(checks.size, rows.length, "one check id per row");
  /* Each row's code is the one promote answers when its condition is met. */
  const { p, head } = held();
  const got = {
    PROMOTE_SNAP_KEY_UNSTATED: p.promote({ ...create("INFO-2026-0009", infoDoc("INFO-2026-0009")), snapKey: " " }),
    PROMOTED_FILE_PATH_UNSTATED: p.promote(create("INFO-2026-0009", infoDoc("INFO-2026-0009"), { files: [{ text: "x" }] })),
    PROMOTED_FILE_CONTENT_UNSTATED: p.promote(create("INFO-2026-0009", infoDoc("INFO-2026-0009"), { files: [{ path: "bundle.md" }] })),
    PROMOTED_FILE_BYTES_UNSTATED: p.promote(create("INFO-2026-0009", infoDoc("INFO-2026-0009"), { files: [{ path: "bundle.md", text: infoDoc("INFO-2026-0009") }, { path: "b", blobSha: "a".repeat(64) }] })),
    BUNDLE_MD_UNREADABLE: p.promote(revise(ID, head.bundleSha, "no front matter")),
    PROMOTED_TYPE_UNSTATED: p.promote(create("INFO-2026-0009", doc({ id: "INFO-2026-0009", current_state: "collected", created: T0, last_updated: T0 }))),
    PROMOTED_FIELD_UNSTATED: p.promote(create("INFO-2026-0009", doc({ id: "INFO-2026-0009", object_type: "information" }))),
    REVISION_REDATES_CREATION: p.promote(revise(ID, head.bundleSha, infoDoc(ID, { created: T1 }))),
    REVISION_REGROUPS_BUNDLE: p.promote(revise(ID, head.bundleSha, infoDoc(ID, { group: "another-group" }))),
    BUNDLE_ID_DISAGREES: p.promote(create("INFO-2026-0009", infoDoc("INFO-2026-0010"))),
    ENVELOPE_DATES_DISAGREE: p.promote(create("INFO-2026-0009", infoDoc("INFO-2026-0009"), { meta: { last_updated: T1 } })),
    STATE_MOVE_UNDECLARED: p.promote(revise(ID, head.bundleSha, infoDoc(ID, { current_state: "nonsense" }))),
    PROJECT_STAGE_COMPUTED: p.promote({ base: null, snapKey: "s", author: "member:ann", meta: {},
      files: [{ path: "bundle.md", text: doc({ object_type: "project", title: "Staged", current_state: "matured", created: T0, last_updated: T0 }) }] }),
    /* R57: a leg resting on a counsel matter's bundle, from a document of no project. */
    COUNSEL_MATTER_NOT_EVIDENCE: (() => {
      const c = makePromotion({ scopes: { "PROJ-2026-0001-counsel": "counsel_matter" } });
      assert.equal(c.p.promote(create("INFO-2026-0011", infoDoc("INFO-2026-0011", { project: "PROJ-2026-0001-counsel" }))).ok, true);
      return c.p.promote(create("INFO-2026-0012", infoDoc("INFO-2026-0012").replace("---\n\n", "basis:\n  - target: INFO-2026-0011\n    role: supports\n---\n\n")));
    })(),
  };
  assert.deepEqual(Object.keys(got).sort(), rows.map(([c]) => c).sort());
  const byCode = new Map(rows);
  for (const [code, r] of Object.entries(got))
    assert.deepEqual([r.reason, r.code, r.check, r.translation], [code, code, present(byCode.get(code), code).check, present(byCode.get(code), code).translation], code);
});

test("R52: the recorded criticality is crucial when the document's own front matter or the envelope says so; otherwise the envelope's", () => {
  const { p, record } = makePromotion();
  /** @param {string} id */
  const crit = (id) => present(record.one("SELECT criticality FROM bundles WHERE bundle_id=?", id), "the row").criticality;
  /** @type {[string, string | undefined, string | undefined, string | null][]} */
  const cases = [
    ["INFO-2026-0101", "crucial", undefined, "crucial"],      // the document alone says crucial: recorded crucial
    ["INFO-2026-0102", undefined, "crucial", "crucial"],      // the envelope alone, as before
    ["INFO-2026-0103", "crucial", "routine", "crucial"],      // either says so
    ["INFO-2026-0104", "routine", "crucial", "crucial"],
    ["INFO-2026-0105", "routine", "elevated", "elevated"],    // neither: the envelope's, as before
    ["INFO-2026-0106", "routine", undefined, null],
    ["INFO-2026-0107", undefined, undefined, null],
  ];
  for (const [id, said, asked, want] of cases) {
    const r = p.promote(create(id, infoDoc(id, { criticality: said }), { meta: asked === undefined ? {} : { criticality: asked } }));
    assert.equal(r.ok, true, JSON.stringify(r));
    assert.equal(crit(id), want, id);
  }
  /* A revision is recorded the same way: the document now saying crucial makes the row crucial. */
  const h = present(record.head("INFO-2026-0107"), "the head");
  assert.equal(p.promote(revise("INFO-2026-0107", h.bundleSha, infoDoc("INFO-2026-0107", { criticality: "crucial" }))).ok, true);
  assert.equal(crit("INFO-2026-0107"), "crucial");
  /* Only the word crucial is read from the document: a nested or body `criticality: crucial` is not the document's. */
  const nested = doc({ id: "INFO-2026-0108", object_type: "information", title: "A report", current_state: "collected", prior_state: null,
    created: T0, last_updated: T0, group: "test-group" }, "\n## Summary\n\ncriticality: crucial\n\n## Session Log\n");
  assert.equal(p.promote(create("INFO-2026-0108", nested)).ok, true);
  assert.equal(crit("INFO-2026-0108"), null);
});

test("R53: every bundle is committed with the project its document states, which bundleInfo().project then holds; none stated, or a project's own bundle, is no project", () => {
  const { p, record } = makePromotion();
  const proj = p.promote({ base: null, snapKey: "p", author: "member:ann", ownerMemberId: "ann", meta: {},
    files: [{ path: "bundle.md", text: doc({ object_type: "project", title: "Sewer Fund", current_state: "forming", created: T0, last_updated: T0 }) }] });
  assert.equal(proj.ok, true, JSON.stringify(proj));
  const P1 = proj.bundleId;
  /* A plan's and an escalation's documents state their project; an information item states none. */
  const pln = "PLN-2026-0001", esc = "ESC-2026-0001";
  const r1 = p.promote(create(pln, doc({ id: pln, object_type: "action_plan", title: "Plan", current_state: "open", created: T0,
    last_updated: T0, group: "test-group", project: P1 })));
  const r2 = p.promote(create(esc, doc({ id: esc, object_type: "escalation", title: "Escalation", current_state: "drafted", created: T0,
    last_updated: T0, group: "test-group", project: P1 })));
  const r3 = p.promote(create(ID, infoDoc(ID)));
  assert.deepEqual([r1.ok, r2.ok, r3.ok], [true, true, true], JSON.stringify([r1, r2, r3]));
  assert.deepEqual([pln, esc, ID, P1].map((id) => present(record.bundleInfo(id), "the bundle's info").project), [P1, P1, null, null]);
  /* The project's own bundle is committed with none, even when its document names one. */
  const own = liveText(record.readFile(P1, "bundle.md")).replace(/^---\n/, `---\nproject: ${P1}\n`);
  assert.equal(p.promote(revise(P1, proj.bundleSha, own)).ok, true);
  assert.equal(present(record.bundleInfo(P1), "the bundle's info").project, null);
  /* A revision writes the project its document now states: a blank or absent one is none, a changed one is the new one. */
  /** @param {string} id */
  const at = (id) => present(record.head(id), "the head").bundleSha;
  /** @param {string | undefined} project */
  const plnText = (project) => doc({ id: pln, object_type: "action_plan", title: "Plan", current_state: "open", created: T0,
    last_updated: T0, group: "test-group", project });
  assert.equal(p.promote(revise(pln, at(pln), plnText("PROJ-2026-0002-other"), { snapKey: "k3" })).ok, true);
  assert.equal(present(record.bundleInfo(pln), "the bundle's info").project, "PROJ-2026-0002-other");
  assert.equal(p.promote(revise(pln, at(pln), plnText(""), { snapKey: "k4" })).ok, true);
  assert.equal(present(record.bundleInfo(pln), "the bundle's info").project, null);
  assert.equal(p.promote(revise(pln, at(pln), plnText(undefined), { snapKey: "k5" })).ok, true);
  assert.equal(present(record.bundleInfo(pln), "the bundle's info").project, null);
  /* What the commit is handed is exactly that: record-core is asked to record each. */
  assert.deepEqual(record.commitCalls.filter((c) => c.bundleId === pln).map((c) => c.project), [P1, "PROJ-2026-0002-other", null, null]);
});
