/* review: the authoring acts, draft, grant and revoke (R1–R7, R27), at `act`, and the op map's stamps (R22, R29). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { standard, P, Q, V, SECRET, NOW, drafted, granted, copied, refused as refusal } from "./fixture.mjs";
import { REVIEW_COPY_CHECKS, REVIEW_DRAFT_FIELDS, REVIEW_RECIPIENT_MAX, REVIEW_DRAFT_MAX, reviewOps,
         caseIdentitySentence, noReviewCopy } from "../../../src/review/index.mjs";
import { PROJECT_VISIBILITY_CHECKS } from "../../../src/membership/index.mjs";
import { mintExhausted, RECORD_CORE_CHECKS } from "../../../src/record-core/index.mjs";
import { word, localize } from "../../../src/setup-words/index.mjs";
/** @import { Review, ReviewRefusal, ReviewHost, ReviewFactoryDeps } from "../../../src/review/index.mjs" */
/** @import { ReviewCheckCode } from "../../../src/review/checks.mjs" */
/** @import { Row } from "../../../src/record-core/index.mjs" */

/* the identity sentences a member reads, read from the word table and never copied (K3810, K4205) */
/** @param {number} edition @param {string} caseId */
const NEXT = (edition, caseId) => word("review.text.next_edition", { edition: String(edition), case_id: caseId });
/** @param {number} edition @param {string} caseId */
const NEXT_AND_NEW = (edition, caseId) => word("review.text.next_edition_draft", { edition: String(edition), case_id: caseId });
const NEW_CASE = word("review.text.new_case_whose");
const DERIVED = word("review.index.derived_case_identity");
/* a grant's boundTo, once, through localize */
/** @param {string} identity @param {string} [v1] */
const BOUND_TO = (identity, v1 = "") => localize("review.index.this_grant_reads_caseidentitysentence_and", "this grant reads {caseIdentitySentence} and nothing else. It ends when it is revoked, and when that edition is published and signed.{v1}", { caseIdentitySentence: identity, v1 });

/** @param {ReviewCheckCode} code */
const row = (code) => REVIEW_COPY_CHECKS[code];
/** @param {{ok: boolean}} r @param {ReviewCheckCode} code @returns {asserts r is ReviewRefusal} */
function refused(r, code) {
  assert.equal(r.ok, false, JSON.stringify(r).slice(0, 300));
  const f = refusal(r);
  assert.deepEqual([f.reason, f.code, f.check, f.translation], [code, code, row(code).check, row(code).translation]);
  assert.equal(typeof f.detail, "string");
}
/* a row the test reads back, there (a missing row fails here, as reading its column would) */
/** @param {Row | null} r @returns {Row} */
const held = (r) => { assert.ok(r, "the row is there"); return r; };
/** @param {Row} r @returns {{[field: string]: unknown}} */
const paramsOf = (r) => {
  const text = r.params;
  if (typeof text !== "string") throw new Error(`params is not text: ${String(text)}`);
  return /** @type {{[field: string]: unknown}} the module's own stored params */ (JSON.parse(text));
};
/** @param {{r: Review}} w @param {string} [author] @param {{[field: string]: unknown}} [extra] */
const draft = (w, author = "ann", extra = {}) => w.r.act({ act: "draft", author, project: P, statement: "S", ...extra });

test("R1: an empty or machine author is MACHINE_CANNOT_REVIEW (C-32.16) before any act is chosen; any other act is REVIEW_UNKNOWN_ACT (C-87.2)", () => {
  const w = standard();
  const before = w.snapshot();
  for (const author of [null, undefined, "", "   ", "class:admin", "class:member", "class:daemon", "class:ai", "token:admin"])
    for (const act of ["draft", "grant", "revoke", "nonsense", ""]) {
      const r = w.r.act({ act, author, project: P, draft: "DRAFT-2026-0001", grant: "RVG-2026-0001",
                          recipient: "x", secretSha: SECRET(1) });
      refused(r, "MACHINE_CANNOT_REVIEW");
      assert.equal(r.check, "C-32.16");
    }
  for (const act of ["nonsense", "", "publish", "DRAFT", undefined]) {
    const r = w.r.act(act === undefined ? { author: "ann" } : { act, author: "ann" });
    refused(r, "REVIEW_UNKNOWN_ACT");
    assert.equal(r.act, act ?? "");
  }
  assert.deepEqual(w.snapshot(), before, "a refused act writes nothing");
});

test("R2: draft needs edit permission; grant and revoke need ownership, no administrator arm; not permitted and not there are one answer, varying only with the act", () => {
  const w = standard();
  /* draft: an owner or a joined participant; never invited, leaving, an administrator or an outsider */
  for (const m of ["ann", "bea", "ed"]) assert.equal(draft(w, m).ok, true, m);
  const deniedDraft = [];
  for (const m of ["ivy", "lee", "adm", "out", "quinn"]) {
    const r = draft(w, m);
    refused(r, "REVIEW_NOT_PROJECT_OWNER");
    deniedDraft.push(JSON.stringify(r));
  }
  /* a project that does not exist, and a draft that does not exist, answer exactly as not permitted */
  deniedDraft.push(JSON.stringify(w.r.act({ act: "draft", author: "ann", project: "PROJ-2026-9999-none" })));
  deniedDraft.push(JSON.stringify(w.r.act({ act: "draft", author: "ann", draft: "DRAFT-2026-9999" })));
  assert.equal(new Set(deniedDraft).size, 1, "one answer for every caller without the draft's authority");
  const d = drafted(draft(w, "ed"));
  /* grant: owners only */
  let n = 0;
  for (const m of ["ann", "bea"])
    assert.equal(w.r.act({ act: "grant", author: m, draft: d.draftId, recipient: "R", secretSha: SECRET(++n) }).ok, true);
  const deniedGrant = ["ed", "ivy", "lee", "adm", "out", "quinn"].map((m) =>
    w.r.act({ act: "grant", author: m, draft: d.draftId, recipient: "R", secretSha: SECRET(90) }));
  deniedGrant.push(w.r.act({ act: "grant", author: "ann", draft: "DRAFT-2026-9999", recipient: "R", secretSha: SECRET(90) }));
  for (const r of deniedGrant) refused(r, "REVIEW_NOT_PROJECT_OWNER");
  assert.equal(new Set(deniedGrant.map((r) => JSON.stringify(r))).size, 1);
  /* revoke: owners only */
  const g = granted(w.r.act({ act: "grant", author: "ann", draft: d.draftId, recipient: "R", secretSha: SECRET(50) }));
  const deniedRevoke = ["ed", "ivy", "lee", "adm", "out", "quinn"].map((m) => w.r.act({ act: "revoke", author: m, grant: g.grantId }));
  deniedRevoke.push(w.r.act({ act: "revoke", author: "ann", grant: "RVG-2026-9999" }));
  for (const r of deniedRevoke) refused(r, "REVIEW_NOT_PROJECT_OWNER");
  assert.equal(new Set(deniedRevoke.map((r) => JSON.stringify(r))).size, 1);
  assert.equal(held(w.row(`SELECT revoked_at FROM review_grants WHERE grant_id=?`, g.grantId)).revoked_at, null);
  assert.equal(w.r.act({ act: "revoke", author: "bea", grant: g.grantId }).ok, true, "any owner revokes");
  /* the detail varies with the act, and with nothing else */
  const details = [deniedDraft[0], JSON.stringify(deniedGrant[0]), JSON.stringify(deniedRevoke[0])].map((s) => /** @type {{detail: unknown}} the module's own answer, as JSON */ (JSON.parse(String(s))).detail);
  assert.equal(new Set(details).size, 3);
});

test("R3: the draft's refusals, in order", () => {
  const w = standard();
  w.discoverable(Q, "quinn");
  /* a new draft under a discoverable project the caller is outside: membership's existence refusal (C-70.1) */
  const ex = w.r.act({ act: "draft", author: "out", project: Q, viewer: V("out") });
  assert.ok(ex.ok === false && "project" in ex, "membership's existence refusal");
  assert.deepEqual([ex.ok, ex.code, ex.check, ex.translation, ex.project],
    [false, "PROJECT_SEEN_NOT_A_PARTICIPANT", "C-70.1", PROJECT_VISIBILITY_CHECKS.PROJECT_SEEN_NOT_A_PARTICIPANT.translation, Q]);
  /* the same outsider on a hidden project: the authority answer, which says nothing of existence */
  refused(w.r.act({ act: "draft", author: "out", project: P, viewer: V("out") }), "REVIEW_NOT_PROJECT_OWNER");
  /* existence is asked before the rest: a named but absent project field for an existing draft is not an existence ask */
  const d = drafted(draft(w, "ann"));
  /* a named draft not held */
  refused(w.r.act({ act: "draft", author: "ann", draft: "DRAFT-2026-0000", project: P }), "REVIEW_NOT_PROJECT_OWNER");
  /* no project */
  refused(w.r.act({ act: "draft", author: "ann" }), "REVIEW_NO_PROJECT");
  refused(w.r.act({ act: "draft", author: "ann", project: "   " }), "REVIEW_NO_PROJECT");
  /* a named project other than the draft's (asked before edit permission) */
  refused(w.r.act({ act: "draft", author: "quinn", draft: d.draftId, project: Q }), "REVIEW_DRAFT_CHANGES_PROJECT");
  /* no edit permission */
  refused(w.r.act({ act: "draft", author: "quinn", draft: d.draftId }), "REVIEW_NOT_PROJECT_OWNER");
  /* a named case this project has not published, and a case of another project, answer alike */
  w.publishedCase("CASE-2026-0007", Q);
  const none = w.r.act({ act: "draft", author: "ann", project: P, caseId: "CASE-2026-0001" });
  const other = w.r.act({ act: "draft", author: "ann", project: P, caseId: "CASE-2026-0007" });
  refused(none, "REVIEW_NO_SUCH_CASE"); refused(other, "REVIEW_NO_SUCH_CASE");
  assert.deepEqual([none.caseId, other.caseId], ["CASE-2026-0001", "CASE-2026-0007"]);
  assert.equal(none.detail.replace("CASE-2026-0001", "X"), other.detail.replace("CASE-2026-0007", "X"));
  /* arguments over 64 KiB as JSON (the kept fields only), and exactly at the limit accepted */
  const big = "x".repeat(REVIEW_DRAFT_MAX);
  refused(w.r.act({ act: "draft", author: "ann", project: P, scope: big }), "REVIEW_DRAFT_TOO_LARGE");
  const fits = REVIEW_DRAFT_MAX - JSON.stringify({ scope: "" }).length;
  assert.equal(w.r.act({ act: "draft", author: "ann", project: P, scope: "x".repeat(fits) }).ok, true);
  assert.equal(w.r.act({ act: "draft", author: "ann", project: P, notAField: big }).ok, true, "a dropped field is not counted");
  /* the order: no such case before too large */
  refused(w.r.act({ act: "draft", author: "ann", project: P, caseId: "CASE-2026-0001", scope: big }), "REVIEW_NO_SUCH_CASE");
});

test("R4: a draft is created under an opaque DRAFT id or edited in place, keeps only publish's fields, and stamps statement_by", () => {
  const w = standard();
  const seqBefore = w.rows(`SELECT * FROM seq`);
  const all = Object.fromEntries(REVIEW_DRAFT_FIELDS.map((k) => [k, k === "newCase" ? false : `v-${k}`]));
  const a = w.r.act({ act: "draft", author: "ed", project: P, ...all, caseId: "", author_kind: "x", draft_id: "y",
                     statement_by: "forged", updated_by: "forged", extra: 1 });
  assert.equal(a.ok, true);
  const d = drafted(a);
  assert.match(d.draftId, /^DRAFT-\d{4}-\d{4}$/);
  assert.deepEqual(w.rows(`SELECT * FROM seq`), seqBefore, "never the DRAFT counter");
  assert.ok(w.row(`SELECT 1 AS m FROM minted_ids WHERE id=?`, d.draftId), "recorded by record-core's opaque minter");
  const stored = held(w.row(`SELECT * FROM case_drafts WHERE draft_id=?`, d.draftId));
  /* every field it keeps, but a blank `caseId` is no case (R37 clears a blank value) */
  assert.deepEqual(Object.keys(paramsOf(stored)).sort(), REVIEW_DRAFT_FIELDS.filter((k) => k !== "caseId").sort());
  assert.deepEqual([stored.project_id, stored.created_by, stored.updated_by, stored.statement_by, stored.created_at],
    [P, "ed", "ed", "ed", NOW]);
  assert.deepEqual(Object.keys(d).sort(), ["caseId", "caseIdentity", "draftId", "edited", "edition", "ok", "project", "read"]);
  assert.deepEqual([d.project, d.edited, d.read], [P, false, `op=reviewcopy&draft=${d.draftId}`]);
  /* two drafts: two ids */
  assert.notEqual(drafted(draft(w, "ed")).draftId, d.draftId);
  /* edit in place: another editor rewriting another field leaves the statement's writer */
  w.clock.now = "2026-09-28T02:00:00.000Z";
  const e = drafted(w.r.act({ act: "draft", author: "ann", draft: d.draftId, statement: "v-statement", scope: "new scope" }));
  assert.deepEqual([e.ok, e.draftId, e.edited], [true, d.draftId, true]);
  let s = held(w.row(`SELECT * FROM case_drafts WHERE draft_id=?`, d.draftId));
  assert.deepEqual([s.updated_by, s.updated_at, s.statement_by, s.created_by], ["ann", "2026-09-28T02:00:00.000Z", "ed", "ed"]);
  assert.deepEqual(paramsOf(s), { ...paramsOf(stored), statement: "v-statement", scope: "new scope" },
    "an edit replaces each field it sends and keeps the rest (R37)");
  /* the text as a case document would print it: a spelling the record cannot tell apart does not move the writer */
  w.r.act({ act: "draft", author: "bea", draft: d.draftId, statement: '  v-statement\n' });
  assert.equal(held(w.row(`SELECT statement_by FROM case_drafts WHERE draft_id=?`, d.draftId)).statement_by, "ed");
  w.r.act({ act: "draft", author: "bea", draft: d.draftId, statement: 'a "new" one' });
  assert.equal(held(w.row(`SELECT statement_by FROM case_drafts WHERE draft_id=?`, d.draftId)).statement_by, "bea");
  w.r.act({ act: "draft", author: "ann", draft: d.draftId, statement: "a 'new' one" });
  assert.equal(held(w.row(`SELECT statement_by FROM case_drafts WHERE draft_id=?`, d.draftId)).statement_by, "bea",
    "a quote printed as the case document prints it is the same statement");
  /* an emptied statement has no writer; a statement written again is its writer's */
  w.r.act({ act: "draft", author: "ann", draft: d.draftId, statement: "  " });
  assert.equal(held(w.row(`SELECT statement_by FROM case_drafts WHERE draft_id=?`, d.draftId)).statement_by, null);
  w.r.act({ act: "draft", author: "ed", draft: d.draftId, statement: "a 'new' one" });
  assert.equal(held(w.row(`SELECT statement_by FROM case_drafts WHERE draft_id=?`, d.draftId)).statement_by, "ed");
  /* a draft whose writer was never recorded is stamped by a write that supplies its statement, even unchanged */
  w.st.sql.exec(`UPDATE case_drafts SET statement_by=NULL WHERE draft_id=?`, d.draftId);
  w.r.act({ act: "draft", author: "bea", draft: d.draftId, statement: "a 'new' one" });
  assert.equal(held(w.row(`SELECT statement_by FROM case_drafts WHERE draft_id=?`, d.draftId)).statement_by, "bea");
});

test("R5: a draft's case identity is read from the published record every time; the stated edition and the four sentences", () => {
  const w = standard();
  w.publishedCase("CASE-2026-0001", P, 2);
  const named = drafted(w.r.act({ act: "draft", author: "ann", project: P, caseId: " CASE-2026-0001 " }));
  assert.deepEqual([named.caseId, named.edition, named.caseIdentity],
    ["CASE-2026-0001", 3, NEXT(3, "CASE-2026-0001")]);
  assert.equal(held(w.row(`SELECT case_id FROM case_drafts WHERE draft_id=?`, named.draftId)).case_id, "CASE-2026-0001");
  assert.equal(paramsOf(held(w.row(`SELECT params FROM case_drafts WHERE draft_id=?`, named.draftId))).caseId, "CASE-2026-0001");
  assert.equal(w.r.draftIdentity(w.row(`SELECT * FROM case_drafts WHERE draft_id=?`, named.draftId)).edition, 3);
  w.publishedCase("CASE-2026-0001", P, 3);
  assert.deepEqual(w.r.draftIdentity(w.row(`SELECT * FROM case_drafts WHERE draft_id=?`, named.draftId)),
    { caseId: "CASE-2026-0001", edition: 4 }, "never stored: the next read reads the record again");
  const both = drafted(w.r.act({ act: "draft", author: "ann", project: P, caseId: "CASE-2026-0001", newCase: true }));
  assert.deepEqual([both.edition, both.caseIdentity], [4, caseIdentitySentence("CASE-2026-0001", 4, true)]);
  assert.equal(both.caseIdentity, NEXT_AND_NEW(4, "CASE-2026-0001"));
  const fresh = drafted(w.r.act({ act: "draft", author: "ann", project: P, newCase: "yes" }));
  assert.deepEqual([fresh.caseId, fresh.edition], [null, 1]);
  assert.equal(fresh.caseIdentity, NEW_CASE);
  const derived = drafted(w.r.act({ act: "draft", author: "ann", project: P }));
  assert.deepEqual([derived.caseId, derived.edition], [null, null], "derived: the edition is not stated");
  assert.equal(derived.caseIdentity, DERIVED);
  assert.deepEqual(w.r.draftIdentity({ case_id: null }), { caseId: null, edition: 1 }, "internally edition 1");
  assert.equal(new Set([named.caseIdentity, both.caseIdentity, fresh.caseIdentity, derived.caseIdentity]).size, 4);
});

test("R6: grant's refusals in order, and a grant bound to the draft's case identity at issue", () => {
  const w = standard();
  const d = drafted(draft(w, "ed"));
  refused(w.r.act({ act: "grant", author: "ann", draft: d.draftId, recipient: "", secretSha: "bad" }), "REVIEW_NO_RECIPIENT");
  for (const recipient of ["", "   ", "a\nb", "a\rb", "x".repeat(REVIEW_RECIPIENT_MAX + 1), null])
    refused(w.r.act({ act: "grant", author: "ann", draft: d.draftId, recipient, secretSha: SECRET(1) }), "REVIEW_NO_RECIPIENT");
  for (const secretSha of [null, "", "A".repeat(64), "a".repeat(63), "g".repeat(64), SECRET(1) + "0"])
    refused(w.r.act({ act: "grant", author: "ann", draft: d.draftId, recipient: "R", secretSha }), "REVIEW_NO_SECRET");
  assert.equal(w.count("review_grants"), 0);
  const a = w.r.act({ act: "grant", author: "ann", draft: d.draftId, recipient: ` ${"x".repeat(REVIEW_RECIPIENT_MAX)} `,
                      secretSha: SECRET(1) });
  assert.equal(a.ok, true);
  const g = granted(a);
  assert.match(g.grantId, /^RVG-\d{4}-\d{4}$/);
  assert.deepEqual([g.draftId, g.caseId, g.edition, g.recipient, g.issuedBy, g.issuedAt],
    [d.draftId, null, null, "x".repeat(REVIEW_RECIPIENT_MAX), "ann", NOW]);
  assert.equal(g.boundTo, BOUND_TO(DERIVED));
  const stored = held(w.row(`SELECT * FROM review_grants WHERE grant_id=?`, g.grantId));
  assert.deepEqual([stored.case_id, stored.edition, stored.secret_sha, stored.issued_by, stored.revoked_at],
    [null, 1, SECRET(1), "ann", null]);
  /* bound to a named case's next edition, and to a new case's edition 1, stated */
  w.publishedCase("CASE-2026-0001", P, 1);
  const n = drafted(w.r.act({ act: "draft", author: "ann", project: P, caseId: "CASE-2026-0001" }));
  const gn = granted(w.r.act({ act: "grant", author: "ann", draft: n.draftId, recipient: "R", secretSha: SECRET(2) }));
  assert.deepEqual([gn.caseId, gn.edition], ["CASE-2026-0001", 2]);
  assert.equal(gn.boundTo, BOUND_TO(NEXT(2, "CASE-2026-0001")));
  const f = drafted(w.r.act({ act: "draft", author: "ann", project: P, newCase: true }));
  assert.equal(granted(w.r.act({ act: "grant", author: "ann", draft: f.draftId, recipient: "R", secretSha: SECRET(3) })).edition, 1);
});

test("R7: revoke's refusals; a revocation is recorded once and a repeat answers the first, unchanged", () => {
  const w = standard();
  const d = drafted(draft(w, "ann"));
  const g = granted(w.r.act({ act: "grant", author: "ann", draft: d.draftId, recipient: "R", secretSha: SECRET(1) }));
  for (const grant of [null, "", "  "]) refused(w.r.act({ act: "revoke", author: "out", grant }), "REVIEW_NO_GRANT");
  refused(w.r.act({ act: "revoke", author: "ann", grant: "RVG-2026-0000" }), "REVIEW_NOT_PROJECT_OWNER");
  w.clock.now = "2026-09-28T03:00:00.000Z";
  const first = w.r.act({ act: "revoke", author: "bea", grant: ` ${g.grantId} ` });
  assert.deepEqual(first, { ok: true, existed: false, grantId: g.grantId, revokedBy: "bea", revokedAt: "2026-09-28T03:00:00.000Z" });
  w.clock.now = "2026-09-28T04:00:00.000Z";
  const again = w.r.act({ act: "revoke", author: "ann", grant: g.grantId });
  assert.deepEqual(again, { ok: true, existed: true, grantId: g.grantId, revokedBy: "bea", revokedAt: "2026-09-28T03:00:00.000Z" });
  const s = held(w.row(`SELECT revoked_by, revoked_at FROM review_grants WHERE grant_id=?`, g.grantId));
  assert.deepEqual([s.revoked_by, s.revoked_at], ["bea", "2026-09-28T03:00:00.000Z"]);
});

test("R22: every authorship field is the control plane's stamp, never a body's", () => {
  const w = standard();
  /** @param {{[key: string]: string}} q */
  const url = (q) => new URL(`https://x/?${new URLSearchParams(q)}`);
  /** @param {{[key: string]: string}} q @param {unknown} body */
  const ops = (q, body) => reviewOps(w.r, url(q), body);
  const a = ops({ author: "ed", viewer: V("ed") }, { project: P, statement: "S", author: "ann", act: "grant",
                                                     viewer: V("quinn") }).casedraft();
  assert.equal(a.ok, true);
  const d = drafted(a);
  let s = held(w.row(`SELECT * FROM case_drafts WHERE draft_id=?`, d.draftId));
  assert.deepEqual([s.created_by, s.updated_by, s.statement_by], ["ed", "ed", "ed"]);
  refused(ops({}, { project: P, author: "ann" }).casedraft(), "MACHINE_CANNOT_REVIEW");
  /* R29: the fingerprint is the control plane's body stamp; `author` stays the query's */
  const g = granted(ops({ author: "ann" }, { draft: d.draftId, recipient: "R", author: "ed", secretSha: SECRET(1) }).reviewgrant());
  assert.deepEqual([g.ok, g.issuedBy], [true, "ann"]);
  assert.equal(held(w.row(`SELECT secret_sha FROM review_grants WHERE grant_id=?`, g.grantId)).secret_sha, SECRET(1));
  refused(ops({}, { draft: d.draftId, recipient: "R", author: "ann", secretSha: SECRET(2) }).reviewgrant(), "MACHINE_CANNOT_REVIEW");
  refused(ops({ author: "ed" }, { grant: g.grantId, author: "ann" }).reviewrevoke(), "REVIEW_NOT_PROJECT_OWNER");
  /* a comment's author is the stamped viewer or the stamped secret's grant */
  const c = ops({ draft: d.draftId, viewer: V("ed") }, { text: "hi", author: "ann", viewer: V("ann") }).reviewcomment();
  assert.ok(c.ok, "the member's comment is written");
  assert.deepEqual([c.comment.author_kind, c.comment.author], ["member", "ed"]);
  const rc = ops({ bySecret: "1" }, { text: "hi", author: "ann", secretSha: SECRET(1) }).reviewcomment();
  assert.ok(rc.ok, "the recipient's comment is written");
  assert.deepEqual([rc.comment.author_kind, rc.comment.author, rc.comment.grant_id], ["recipient", g.grantId, g.grantId]);
  assert.equal(refusal(ops({}, { text: "hi", secretSha: SECRET(1), bySecret: "1" }).reviewcomment()).code, "NO_REVIEW_COPY",
    "bySecret is a stamp too: without it the secret is not a door");
  /* the read and the list take their viewer from the stamp */
  assert.equal(refusal(ops({ draft: d.draftId, viewer: V("out") }, { viewer: V("ann") }).reviewcopy()).code, "NO_REVIEW_COPY");
  assert.equal(refusal(ops({ project: P, viewer: V("out") }, { viewer: V("ann") }).casedrafts()).code, "NO_REVIEW_COPY");
  assert.equal(ops({ project: P, viewer: V("ivy") }, {}).casedrafts().ok, true);
});

test("R29: reviewgrant, reviewcopy and reviewcomment take secretSha from the body only, never the query; bySecret, author and viewer stay query stamps", () => {
  const w = standard();
  /** @param {{[key: string]: string}} q */
  const url = (q) => new URL(`https://x/?${new URLSearchParams(q)}`);
  /** @param {{[key: string]: string}} q @param {unknown} body */
  const ops = (q, body) => reviewOps(w.r, url(q), body);
  const d = drafted(draft(w, "ann"));
  /* reviewgrant: a fingerprint in the query only is never read, so the grant is refused for want of one, writing nothing */
  const before = w.snapshot();
  for (const body of [{}, { secretSha: null }, { secretSha: "" }, undefined, null])
    refused(ops({ author: "ann", secretSha: SECRET(1) }, body === undefined ? undefined
      : { draft: d.draftId, recipient: "R", ...(body || {}) }).reviewgrant(),
      body === undefined ? "REVIEW_NOT_PROJECT_OWNER" : "REVIEW_NO_SECRET");
  refused(ops({ author: "ann", secretSha: SECRET(1), draft: d.draftId, recipient: "R" }, {}).reviewgrant(), "REVIEW_NO_SECRET");
  assert.deepEqual(w.snapshot(), before, "a query fingerprint writes no grant");
  /* the body's fingerprint is the one recorded, whatever the query says */
  const ga = ops({ author: "ann", secretSha: SECRET(9) }, { draft: d.draftId, recipient: "R", secretSha: SECRET(1) }).reviewgrant();
  assert.equal(ga.ok, true);
  const g = granted(ga);
  assert.equal(held(w.row(`SELECT secret_sha FROM review_grants WHERE grant_id=?`, g.grantId)).secret_sha, SECRET(1));
  assert.equal(w.count("review_grants"), 1);
  /* reviewcopy and reviewcomment: the grant door opens on the body's fingerprint (positive control) ... */
  const copy = ops({ draft: d.draftId, bySecret: "1" }, { secretSha: SECRET(1) }).reviewcopy();
  assert.ok(copy.ok && copy.kind === "review-copy", "one draft's copy");
  assert.deepEqual([copy.ok, copy.reader], [true, "recipient"]);
  const c = ops({ draft: d.draftId, bySecret: "1" }, { secretSha: SECRET(1), text: "seen" }).reviewcomment();
  assert.ok(c.ok, "the recipient's comment is written");
  assert.deepEqual([c.ok, c.comment.author_kind, c.comment.grant_id], [true, "recipient", g.grantId]);
  /* ... and on a query fingerprint answers the dead answer, byte-identical, writing no comment */
  const dead = JSON.stringify(noReviewCopy());
  const comments = w.count("review_comments");
  for (const body of [{}, { secretSha: null }, { secretSha: SECRET(9) }]) {
    assert.equal(JSON.stringify(ops({ draft: d.draftId, bySecret: "1", secretSha: SECRET(1) }, body).reviewcopy()), dead);
    assert.equal(JSON.stringify(ops({ bySecret: "1", secretSha: SECRET(1) }, body).reviewcopy()), dead);
    assert.equal(JSON.stringify(ops({ draft: d.draftId, bySecret: "1", secretSha: SECRET(1) },
                                    { ...body, text: "hi" }).reviewcomment()), dead);
  }
  assert.equal(w.count("review_comments"), comments, "a query fingerprint writes no comment");
  /* bySecret, author and viewer stay query stamps: in the body they are not read */
  assert.equal(JSON.stringify(ops({ draft: d.draftId }, { secretSha: SECRET(1), bySecret: "1", viewer: V("ann") }).reviewcopy()), dead);
  const member = ops({ draft: d.draftId, viewer: V("ann") }, { secretSha: SECRET(1) }).reviewcopy();
  assert.ok(member.ok && member.kind === "review-copy", "one draft's copy");
  assert.equal(member.reader, "member");
  refused(ops({}, { draft: d.draftId, recipient: "R", secretSha: SECRET(2), author: "ann" }).reviewgrant(), "MACHINE_CANNOT_REVIEW");
});

test("R4, R6: an opaque id standing in a live row when the module starts is never drawn again, even after a purge deletes the row", async () => {
  const { storage } = await import("./fixture.mjs");
  const { recordOf, RECORD_SCHEMA } = await import("../../../src/record-core/index.mjs");
  const { membershipOf } = await import("../../../src/membership/index.mjs");
  const { reviewOf, REVIEW_SCHEMA } = await import("../../../src/review/index.mjs");
  const st = storage();
  const host = /** @type {ReviewHost} the test's own storage, as the providers take a host */ (/** @type {unknown} */ ({ storage: st }));
  /** @param {string} t */
  const ddl = (t) => t.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n").split(";").map((x) => x.trim()).filter(Boolean);
  for (const t of [...ddl(RECORD_SCHEMA), ...ddl(REVIEW_SCHEMA)]) st.db.exec(t);
  /* rows an earlier build wrote, before the ledger knew them */
  st.sql.exec(`INSERT INTO case_drafts (draft_id,project_id,case_id,params,created_by,created_at,updated_by,updated_at)
               VALUES ('DRAFT-2026-7316','P',NULL,'{}','a','t','a','t')`);
  st.sql.exec(`INSERT INTO review_grants (grant_id,draft_id,case_id,edition,recipient,secret_sha,issued_by,issued_at)
               VALUES ('RVG-2026-7316','DRAFT-2026-0417',NULL,1,'r','${SECRET(1)}','a','t')`);
  const record = recordOf(host, { evidence: null, evidencePrefix: "bio/captures/" });
  record.migrate();
  const membership = membershipOf(host, { record });
  membership.migrate();
  reviewOf(host, /** @type {ReviewFactoryDeps} the wrong kind, on purpose: only the providers a start reaches */ (/** @type {unknown} */ ({
                   record, membership, publication: { registerReviewProvider: () => ({ ok: true }) },
                   caseAccount: { registerReviewComments: () => ({ ok: true }) },
                   ratification: { registerApprovalReader: () => ({ ok: true }) } })));
  const minted = st.sql.exec(`SELECT id FROM minted_ids ORDER BY id`).toArray().map((r) => r.id);
  for (const id of ["DRAFT-2026-0417", "DRAFT-2026-7316", "RVG-2026-7316"]) assert.ok(minted.includes(id), id);
  record.purge({});
  assert.equal(st.sql.exec(`SELECT COUNT(*) AS n FROM case_drafts`).one().n, 0);
  const again = st.sql.exec(`SELECT id FROM minted_ids ORDER BY id`).toArray().map((r) => r.id);
  assert.deepEqual(again, minted, "the ledger outlives the purge, so none of them can be drawn again");
  /* a store whose ledger table does not exist yet: the module still starts */
  const bare = storage();
  assert.doesNotThrow(() => reviewOf(/** @type {ReviewHost} the test's own storage, as the providers take a host */ (/** @type {unknown} */ ({ storage: bare })),
    /** @type {ReviewFactoryDeps} the wrong kind, on purpose: a record with no ledger table */ (/** @type {unknown} */ ({ record: { declarePurge() {}, seedMintLedger() { throw new Error("no table"); } },
    membership: {}, publication: { registerReviewProvider: () => ({ ok: true }) },
    caseAccount: { registerReviewComments: () => ({ ok: true }) },
    ratification: { registerApprovalReader: () => ({ ok: true }) } }))));
});

test("R27: when no free opaque id can be minted, draft's new draft and grant answer MINT_EXHAUSTED through record-core's mintExhausted (its R62, C-59.6; C-87.12 retired), naming the id, writing nothing", () => {
  const w = standard();
  w.publishedCase("CASE-2026-0001", P, 1);
  const d = drafted(draft(w, "ann", { caseId: "CASE-2026-0001" }));
  /** @type {unknown[]} */
  const asked = [];
  const mint = w.record.mintOpaqueId;
  /* record-core's minter answering none (its R9: 64 draws in a row all collided) */
  w.record.mintOpaqueId = (...a) => { asked.push(a[0]); return null; };
  const before = w.snapshot();
  /* the draft arm: a new draft, named case or not */
  const nd = [draft(w, "ann"), draft(w, "ed", { caseId: "CASE-2026-0001", newCase: true })];
  /* the grant arm */
  const ng = w.r.act({ act: "grant", author: "ann", draft: d.draftId, recipient: "R", secretSha: SECRET(1) });
  /* record-core's one answer, byte for byte: prefix DRAFT or RVG, its row C-59.6 and its translation, nothing added */
  const exhausted = nd.map((r) => { assert.deepEqual(r, mintExhausted("DRAFT")); return r; });
  assert.deepEqual(ng, mintExhausted("RVG"));
  for (const r of [...exhausted, ng]) {
    assert.deepEqual([r.ok, r.reason, r.code, r.check, r.translation],
      [false, "MINT_EXHAUSTED", "MINT_EXHAUSTED", "C-59.6", RECORD_CORE_CHECKS.MINT_EXHAUSTED.translation]);
    assert.match(r.detail, /Nothing was written\.$/);
  }
  for (const r of exhausted) assert.match(r.detail, /free draft id/);
  assert.match(ng.detail, /free grant id/);
  assert.deepEqual([...exhausted.map((r) => r.prefix), ng.prefix], ["DRAFT", "DRAFT", "RVG"]);
  assert.deepEqual(asked, ["DRAFT", "DRAFT", "RVG"]);
  assert.deepEqual(w.snapshot(), before, "nothing written: no draft, no grant, no minted id");
  /* an edit in place mints nothing, and is not refused */
  const e = drafted(w.r.act({ act: "draft", author: "ann", draft: d.draftId, statement: "S2", caseId: "CASE-2026-0001" }));
  assert.deepEqual([e.ok, e.edited, asked.length], [true, true, 3]);
  /* the refusals before the mint still come first */
  refused(w.r.act({ act: "grant", author: "ann", draft: d.draftId, recipient: "", secretSha: SECRET(1) }), "REVIEW_NO_RECIPIENT");
  refused(w.r.act({ act: "draft", author: "ann", project: P, caseId: "CASE-2026-0404" }), "REVIEW_NO_SUCH_CASE");
  assert.equal(asked.length, 3);
  /* a minter that answers again: both acts succeed */
  w.record.mintOpaqueId = mint;
  assert.equal(draft(w, "ann").ok, true);
  assert.equal(w.r.act({ act: "grant", author: "ann", draft: d.draftId, recipient: "R", secretSha: SECRET(1) }).ok, true);
});

test("R5: the four identity sentences, in every answer that prints one (casedraft, casedrafts, reviewcopy, the grant's boundTo), say what the record holds and carry no code", () => {
  const w = standard();
  w.publishedCase("CASE-2026-0001", P, 1);
  const CODE = /\b[A-Z]{2,}(?:_[A-Z0-9]+)+\b/;
  const drafts = {
    named: drafted(w.r.act({ act: "draft", author: "ann", project: P, caseId: "CASE-2026-0001" })),
    both: drafted(w.r.act({ act: "draft", author: "ann", project: P, caseId: "CASE-2026-0001", newCase: true })),
    fresh: drafted(w.r.act({ act: "draft", author: "ann", project: P, newCase: true })),
    derived: drafted(w.r.act({ act: "draft", author: "ann", project: P })),
  };
  const list = w.r.list({ project: P, viewer: V("ann") });
  assert.ok(list.ok, "the project's drafts");
  let n = 0;
  const answers = Object.fromEntries(Object.entries(drafts).map(([k, d]) => {
    const g = granted(w.r.act({ act: "grant", author: "ann", draft: d.draftId, recipient: `R ${k}`, secretSha: SECRET(++n) }));
    assert.equal(g.boundTo, BOUND_TO(d.caseIdentity), `${k}: the grant says the identity the draft answered`);
    const bound = d.caseIdentity;
    const listed = list.drafts.find((x) => x.draft_id === d.draftId);
    assert.ok(listed, `${k}: the draft is listed`);
    return [k, [d.caseIdentity, listed.case.identity,
                copied(w.r.copy({ draft: d.draftId, viewer: V("ann") })).case.identity,
                copied(w.r.copy({ secretSha: SECRET(n), bySecret: true })).case.identity, bound]];
  }));
  for (const [k, said] of Object.entries(answers)) {
    assert.equal(said.length, 5);
    assert.equal(new Set(said).size, 1, `${k}: one sentence in every answer`);
    for (const s of said) assert.doesNotMatch(s, CODE, `${k}: no code in a reader's sentence`);
  }
  const [named, both, fresh, derived] = ["named", "both", "fresh", "derived"].map((k) => {
    const said = answers[k];
    assert.ok(said, k);
    return said[0];
  });
  /* a named case: its next edition, read from the published record */
  assert.equal(named, NEXT(2, "CASE-2026-0001"));
  /* a named case and newCase: publication refuses the pair, so which case is undetermined; never "the next edition" alone */
  assert.equal(both, NEXT_AND_NEW(2, "CASE-2026-0001"));
  assert.notEqual(both, named);
  /* newCase alone: a new case, whose id only publication mints */
  assert.equal(fresh, NEW_CASE);
  /* neither: derived at publication and undetermined here, never "a new case" */
  assert.equal(derived, DERIVED);
  assert.notEqual(derived, NEW_CASE);
  assert.equal(new Set([named, both, fresh, derived]).size, 4);
});
