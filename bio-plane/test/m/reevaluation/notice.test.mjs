/* reevaluation: the cross-version notice, its subject refusals and its question arm (R10, R11; C-80.1, C-80.2), and the
   "changed from" audit (R12, R13). Both are reads: every table is byte-identical across each. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, V, U, projMd, provDoc } from "./fixture.mjs";
import { VERSION_NOTICE_SUBJECT_CHECKS, VERSION_NOTICE_LEGS_MAX, CHANGED_FROM_SENTENCE,
         CHANGED_FROM_AUDIT_LIMIT_DEFAULT, CHANGED_FROM_AUDIT_LIMIT_MAX } from "../../../src/reevaluation/index.mjs";
import { VERSION_NOTICE_STATES, VERSION_NOTICE_GRADES, VERSION_NOTICE_CHECKS } from "../../../src/content/index.mjs";
/** @import { World } from "./fixture.mjs" */
/** @import { VersionNoticeAnswer, AuditEntry } from "../../../src/reevaluation/index.mjs" */

const OLD = "INFO-2026-0001-old", NEW = "INFO-2026-0002-new", Q = "INQ-2026-0001-q", OTHER = "INQ-2026-0002-other";
const ADMIN = "class:admin";

/** A question resting on a passage of an older capture of an address, a newer capture of the same address, a leg on
 *  another question, and a leg on a document with no content row. @param {{newText?: string}} [options] */
function setup({ newText = "something else entirely" } = {}) {
  const w = world();
  const a = w.cap("a", "old"), b = w.cap("b", "new");
  w.doc(OLD, [a]); w.doc(NEW, [b]);
  w.read(a.sha, [U(0, "alpha"), U(1, "the budget was cut")]);
  w.read(b.sha, [U(0, "alpha"), U(1, newText)]);
  w.at(a.sha, "ex.org/doc", "2026-09-01T00:00:00Z"); w.at(b.sha, "ex.org/doc", "2026-09-20T00:00:00Z");
  const cid = w.passage(OLD, a.sha);
  w.inquiry(OTHER, {});
  w.inquiry(Q, { legs: [{ target: OLD, content_id: cid }, { target: OTHER }] });
  return { w, a, b, cid };
}
/* `fn`'s answer is left unstated: the notices it reads are content's notices, which content does not yet state. */
/** @param {World} w */
const quiet = (w, fn) => { const before = w.snapshot(); const r = fn(); assert.deepEqual(w.snapshot(), before, "a read writes nothing"); return r; };
/** A refusal of the notice's subject (C-80.1, C-80.2). @param {VersionNoticeAnswer} a */
const subjectRefused = (a) => { assert.ok("check" in a, "the subject is refused"); return a; };
/** The notices answered. @param {VersionNoticeAnswer} a */
const noticed = (a) => { assert.ok("notices" in a, "the notices are answered"); return a; };

test("R10: exactly one subject (C-80.1); a target that is not a question the viewer may see (C-80.2); a passage's refusal is content's (C-80.3)", () => {
  const { w, cid } = setup();
  const both = quiet(w, () => w.r.versionNotice({ target: Q, content: cid, viewer: ADMIN }));
  assert.deepEqual([both.ok, both.code, both.check, both.translation], [false, "VERSION_NOTICE_NO_SUBJECT", "C-80.1",
    VERSION_NOTICE_SUBJECT_CHECKS.VERSION_NOTICE_NO_SUBJECT.translation]);
  assert.equal(subjectRefused(w.r.versionNotice({ viewer: ADMIN })).code, "VERSION_NOTICE_NO_SUBJECT");
  for (const target of ["INQ-2026-0099-none", OLD]) {
    const r = subjectRefused(w.r.versionNotice({ target, viewer: ADMIN }));
    assert.deepEqual([r.code, r.check, "target" in r ? r.target : undefined], ["VERSION_NOTICE_NO_INQUIRY", "C-80.2", target]);
  }
  const unseen = subjectRefused(w.r.versionNotice({ target: Q, viewer: "nobody" }));
  const absent = subjectRefused(w.r.versionNotice({ target: "INQ-2026-0099-none", viewer: "nobody" }));
  assert.deepEqual([unseen.code, unseen.detail.replace(Q, "X")], [absent.code, absent.detail.replace("INQ-2026-0099-none", "X")],
    "absent and invisible alike");
  // Left unstated by ARCH's decision "A conversion leaves unstated what a provider cannot yet take": content's refusal
  // is not stated by content yet, so this read waits on content.
  /** @type {any} */
  const c = w.r.versionNotice({ content: "9".repeat(64), viewer: ADMIN });
  assert.deepEqual([c.code, c.check, c.translation], ["VERSION_NOTICE_NO_CONTENT", "C-80.3",
    VERSION_NOTICE_CHECKS.VERSION_NOTICE_NO_CONTENT.translation]);
});

test("R11: a question's legs in order, a passage leg carrying content's notice, any other leg not asked; the vocabularies; wrote false", () => {
  const { w, a, b, cid } = setup();
  const r = quiet(w, () => w.r.versionNotice({ target: Q, viewer: ADMIN }));
  assert.deepEqual([r.ok, r.target, r.content, r.count, r.limit, r.truncated, r.wrote, r.proposal_only],
    [true, Q, null, 2, VERSION_NOTICE_LEGS_MAX, false, false, true]);
  assert.deepEqual([r.states, r.grades], [VERSION_NOTICE_STATES, VERSION_NOTICE_GRADES]);
  const [p, o] = r.notices;
  assert.deepEqual([p.ord, p.target, p.content_id, p.capture_sha, p.state, p.newer, p.affects, p.candidates[0].capture_sha],
    [0, OLD, cid, a.sha, "newer_capture_matched", true, "affected", b.sha]);
  assert.deepEqual([o.ord, o.target, o.content_id, o.state, o.newer, o.affects], [1, OTHER, null, "not_asked", null, null]);
  assert.match(o.why, /rests on no cited passage/);
  assert.match(r.visible_to, /visible to you/);
  assert.match(r.says, /nothing was moved/);
  /* the passage arm: content's notice, one subject */
  const one = quiet(w, () => w.r.versionNotice({ content: cid, viewer: ADMIN }));
  assert.deepEqual([one.target, one.content, one.count, one.limit, one.notices[0].content_id], [null, cid, 1, 1, cid]);
  assert.equal(one.notices[0].states, undefined, "the vocabularies ride on the answer once");
  /* limit clamped to 1..200, the applied figure published, truncated measured */
  const l1 = noticed(w.r.versionNotice({ target: Q, limit: 1, viewer: ADMIN }));
  assert.deepEqual([l1.limit, l1.count, l1.truncated], [1, 1, true]);
  assert.equal(noticed(w.r.versionNotice({ target: Q, limit: 9999, viewer: ADMIN })).limit, VERSION_NOTICE_LEGS_MAX);
  assert.equal(noticed(w.r.versionNotice({ target: Q, limit: -3, viewer: ADMIN })).limit, 1);
  assert.equal(noticed(w.r.versionNotice({ target: Q, limit: "junk", viewer: ADMIN })).limit, VERSION_NOTICE_LEGS_MAX);
  /* a member sees the same answer */
  w.member("ann");
  assert.deepEqual(noticed(w.r.versionNotice({ target: Q, viewer: V("ann") })).notices.map((n) => n.state),
    r.notices.map((n) => n.state));
});

/** A document whose body carries the old writer's sentence naming `named`, holding `captures` at `address`.
 *  @param {string} named @returns {string} */
function sentence(named) { return `${CHANGED_FROM_SENTENCE}${named}). Kept for the record.`; }

test("R12: one verdict per live bundle.md holding the literal: right or wrong by the chain's predecessor; undetermined with its reason", () => {
  const w = world();
  const c0 = w.cap("c0", "v0"), c1 = w.cap("c1", "v1"), c2 = w.cap("c2", "v2"), c3 = w.cap("c3", "v3"), c4 = w.cap("c4", "v4");
  w.doc("INFO-2026-0001-first", [c0]);
  w.at(c0.sha, "ex.org/a", "2026-09-01T00:00:00Z");
  w.doc("INFO-2026-0002-right", [c1], { body: sentence("INFO-2026-0001-first") });
  w.at(c1.sha, "ex.org/a", "2026-09-02T00:00:00Z");
  w.doc("INFO-2026-0003-wrong", [c2], { body: sentence("INFO-2026-0009-other") });
  w.at(c2.sha, "ex.org/a", "2026-09-03T00:00:00Z");
  w.doc("INFO-2026-0004-several", [c3], { body: `${sentence("INFO-2026-0001-first")} ${sentence("INFO-2026-0002-right")}` });
  w.doc("INFO-2026-0005-none", [], { body: `${CHANGED_FROM_SENTENCE} nothing named here.` });
  w.doc("INFO-2026-0006-unheld", [c4], { body: sentence("INFO-2026-0001-first") });
  const c5 = w.cap("c5", "v5"), c6 = w.cap("c6", "v6");
  w.doc("INFO-2026-0007-oldest", [c5], { body: sentence("INFO-2026-0001-first") });
  w.at(c5.sha, "ex.org/b", "2026-08-01T00:00:00Z");
  w.doc("INFO-2026-0008-two", [c6, w.cap("c7", "v7")], { body: sentence("INFO-2026-0001-first") });
  w.at(c6.sha, "ex.org/c", "2026-09-01T00:00:00Z"); w.at(w.cap("c7", "v7").sha, "ex.org/d", "2026-09-01T00:00:00Z");
  const r = quiet(w, () => w.r.changedFromAudit({}));
  /** @type {AuditEntry[]} */
  const bundles = r.bundles;
  const by = Object.fromEntries(bundles.map((x) => [x.bundle_id, x]));
  /** The entry for `id`, present. @param {string} id */
  const entry = (id) => { const e = by[id]; assert.ok(e !== undefined, `${id} is affected`); return e; };
  /** The entry for `id`, checked against its chain's predecessor. @param {string} id */
  const checked = (id) => { const e = entry(id); assert.ok(e.verdict !== "undetermined", `${id} is checked`); return e; };
  const right = checked("INFO-2026-0002-right"), wrong = checked("INFO-2026-0003-wrong");
  assert.deepEqual([right.verdict, right.sole_prior, right.predecessor.bundle_id], ["right", true, "INFO-2026-0001-first"]);
  assert.deepEqual([wrong.verdict, wrong.sole_prior, wrong.predecessor.bundle_id], ["wrong", false, "INFO-2026-0002-right"]);
  /** @param {string} id */
  const why = (id) => { const e = entry(id); return [e.verdict, "why" in e ? e.why : undefined]; };
  assert.deepEqual(why("INFO-2026-0004-several"), ["undetermined", "several_named"]);
  const several = entry("INFO-2026-0004-several");
  assert.ok("named_all" in several, "the ids named are listed");
  assert.deepEqual(several.named_all.sort(), ["INFO-2026-0001-first", "INFO-2026-0002-right"]);
  assert.deepEqual(why("INFO-2026-0005-none"), ["undetermined", "no_named_id"]);
  assert.deepEqual(why("INFO-2026-0006-unheld"), ["undetermined", "no_version_held"]);
  assert.deepEqual(why("INFO-2026-0007-oldest"), ["undetermined", "no_prior_version"]);
  const two = entry("INFO-2026-0008-two");
  assert.deepEqual([...why("INFO-2026-0008-two"), "versions_held" in two ? two.versions_held : undefined], ["undetermined", "several_versions_held", 2]);
  assert.equal(by["INFO-2026-0001-first"], undefined, "a bundle without the literal is not affected");
});

test("R13: the three totals count every affected bundle; the listing clamped to 200 by default and 1,000 at most, with offset and truncated; it writes nothing", () => {
  const w = world();
  for (let i = 0; i < 5; i++) w.doc(`INFO-2026-000${i}-x`, [], { body: sentence("INFO-2026-0099-y") });
  const before = w.snapshot();
  const all = w.r.changedFromAudit({});
  assert.deepEqual([all.affected, all.undetermined, all.right, all.wrong, all.total, all.count, all.limit, all.offset, all.truncated, all.wrote],
    [5, 5, 0, 0, 5, 5, CHANGED_FROM_AUDIT_LIMIT_DEFAULT, 0, false, false]);
  const page = w.r.changedFromAudit({ limit: 2, offset: 1 });
  assert.deepEqual([page.affected, page.undetermined, page.count, page.offset, page.truncated, page.bundles.map((b) => b.bundle_id)],
    [5, 5, 2, 1, true, ["INFO-2026-0001-x", "INFO-2026-0002-x"]], "totals are whole; only the listing is bounded");
  assert.equal(w.r.changedFromAudit({ limit: 50000 }).limit, CHANGED_FROM_AUDIT_LIMIT_MAX);
  assert.match(all.note, /never evidence it was right/);
  assert.deepEqual(w.snapshot(), before, "every body stays byte-identical");
});

/* Converted from the old `versionnotice` suite (T18): the gate, the refusal family, and every shape of the read quiet. */
test("R10 R11 (converts versionnotice §4–5): every shape of the read writes nothing; the family is C-80's three rows; a newer version in a project the viewer was not invited to is not in its chain and not named", () => {
  const w = world();
  const a = w.cap("a", "old"), b = w.cap("b", "new");
  w.doc(OLD, [a]);
  const P = w.promotion.promote({ base: null, snapKey: "kp", author: "member:owen", ownerMemberId: "owen",
    files: [{ path: "bundle.md", text: projMd("Closed work", []) }, { path: b.path, text: b.text },
            { path: "data/provenance.json", text: JSON.stringify({ documents: [provDoc(b)] }) }],
    meta: { object_type: "project" },
    register: [{ sha256: b.sha, path: b.path, encoding: "utf8", bytes: Buffer.byteLength(b.text) }] });
  assert.equal(P.ok, true, JSON.stringify(P).slice(0, 300));
  w.read(a.sha, [U(0, "alpha"), U(1, "the budget was cut")]);
  w.read(b.sha, [U(0, "alpha"), U(1, "something else entirely")]);
  w.at(a.sha, "ex.org/doc", "2026-09-01T00:00:00Z"); w.at(b.sha, "ex.org/doc", "2026-09-20T00:00:00Z");
  const cid = w.passage(OLD, a.sha);
  w.inquiry(OTHER, {});
  w.inquiry(Q, { legs: [{ target: OLD, content_id: cid }, { target: OTHER }] });
  w.member("ann"); w.member("owen");
  const shapes = [{ target: Q, viewer: ADMIN }, { target: Q, viewer: V("ann") }, { target: Q, viewer: V("owen") },
                  { content: cid, viewer: ADMIN }, { content: cid, viewer: V("ann") }, { target: Q, limit: 1, viewer: ADMIN },
                  { viewer: ADMIN }, { target: Q, content: cid, viewer: ADMIN }, { target: OLD, viewer: ADMIN },
                  { content: "9".repeat(64), viewer: ADMIN }, { target: Q, viewer: "nobody" }];
  const said = quiet(w, () => shapes.map((s) => w.r.versionNotice(s)));
  assert.deepEqual(said.map((r) => r.ok ? r.notices.length : r.code),
    [2, 2, 2, 1, 1, 1, "VERSION_NOTICE_NO_SUBJECT", "VERSION_NOTICE_NO_SUBJECT", "VERSION_NOTICE_NO_INQUIRY",
     "VERSION_NOTICE_NO_CONTENT", "VERSION_NOTICE_NO_INQUIRY"]);
  const family = { ...VERSION_NOTICE_SUBJECT_CHECKS, ...VERSION_NOTICE_CHECKS };
  assert.deepEqual(Object.values(family).map((r) => r.check).sort(), ["C-80.1", "C-80.2", "C-80.3"]);
  assert.ok(Object.values(family).every((r) => r.translation.length > 60));
  const [asAdmin, asAnn, asOwen] = said;
  assert.deepEqual([asAdmin.notices[0].newer, asAdmin.notices[0].candidates[0].capture_sha], [true, b.sha]);
  assert.deepEqual([asOwen.notices[0].newer, asOwen.notices[0].candidates[0].capture_sha], [true, b.sha], "the project's owner is told");
  assert.deepEqual([asAnn.notices[0].state, asAnn.notices[0].newer], ["no_newer_capture", false],
    "the uninvited reads a chain holding nothing after the cited capture");
  assert.equal(JSON.stringify(asAnn).includes(b.sha) || JSON.stringify(asAnn).includes(P.bundleId), false,
    "nothing names the hidden capture or the project holding it");
  assert.match(asAnn.visible_to, /not in them/);
});
