/* public-read — converts the public-read share of the old suite `bio-plane/test/deliverer.test.mjs` (REC-128: the
   record states who AUTHORISED and who DELIVERED): R2 and R3, `delivered_by` on `publishedList`, `publishedEditions`,
   `publishedCase`'s findings and case document, and the case's served manifest — the founder, a member, and
   UNDETERMINED where nothing was recorded, never read off the signer; R6, the container's `delivered_by` beside every
   `attestor` and its `verify` sentence. The rest of that suite (who the acts take the deliverer from, the standing to
   read or deliver an unsigned case, op=casedocument) belongs to other modules. The old suite drove miniflare; here the
   same facts are rebuilt through the fixture's world, committed as ratification commits them (`commitCaseEdition`,
   `commitEdition`) with the deliverer it would have taken from the session — and, for the legacy rows, with none, as a
   plane before REC-128 committed them. In every row iris SIGNS and somebody else (or nobody recorded) DELIVERS, so a
   `delivered_by` copied from the signer cannot pass. Driven at the module's interface. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, stubOf, bucket, V, NOW, KEY, SIG, legacyCaseCommit } from "./fixture.mjs";
import { bindPublishedPlane, publishedRoutes, assembleCaseContainer } from "../../../src/publication/worker.mjs";
import { readContainer, readPart } from "../../../src/ooxml.mjs";
import { localize } from "../../../src/setup-words/index.mjs";
import { DELIVERER_UNDETERMINED_DETAIL } from "../../../src/deliverer.mjs";
/** @import { PublishedPlane } from "../../../src/publication/worker.mjs" */
/** @import { Bucket, Query } from "./fixture.mjs" */

/* What these tests read of this module's own answers (the store's reads, the Worker's routes and the case file's
   manifest, decoded from its own bytes), each member as the test reads it. */
/** A row of publishedList. @typedef {{bundle_id: unknown, attestor_member: unknown, delivered_by: unknown}} ListRowRead */
/** An edition of publishedEditions. @typedef {{edition: unknown, attestor_member: unknown, delivered_by: unknown}} EditionRead */
/** A signed member as a manifest states it. @typedef {{attestor: {member: unknown}, delivered_by: unknown}} SignedRead */
/** A case file's manifest, decoded. @typedef {{format: unknown, case_document: SignedRead, findings: SignedRead[], verify: string}} ManifestRead */
/** The Worker's publishedcase, decoded. @typedef {{findings: {delivered_by: unknown}[], manifest: {case_document: {delivered_by: unknown}}}} WorkerCaseRead */
/** The first of a list, as reading a member of it reads it: a TypeError where the list is empty.
 *  @template T @param {T[]} list @param {string} what @returns {T} */
const firstOf = (list, what) => {
  const first = list[0];
  if (first === undefined) throw new TypeError(`${what} lists nothing`);
  return first;
};

class StoreSilent extends Error {
  /** @param {string} op */
  constructor(op) { super(op); this.op = op; }
}
/** @param {object} o @param {number} [status] */
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
/** @type {PublishedPlane & {StoreSilent: typeof StoreSilent}} the plane's helpers, and a silence class the binding does not read */
const HELPERS = {
  json, StoreSilent, STORE_SILENT_REASON: "STORE_DID_NOT_ANSWER", STORE_SILENT_DETAIL: "silent", PUBLISHED_STORE: "bio",
  doAnswer: async (res) => { /** @type {unknown} */ let out = null; try { out = await (await res).json(); } catch { out = null; }
                             return out && typeof out === "object" && "ok" in out && out.ok === true
                               ? { answered: true, result: "result" in out ? out.result : undefined } : { answered: false }; },
  storeSilent: (op) => json({ ok: false, reason: "STORE_DID_NOT_ANSWER", op }, 502),
  requiredArgument: (op, argument, shape, error) => ({ ok: false, reason: "REQUIRED_ARGUMENT_MISSING", op, argument, shape, error }),
};
bindPublishedPlane(HELPERS);
/** @param w the world (publication's fixture world, unstated) @param {{PUBLISHED?: Bucket}} env @param {string} op @param {Query} q */
const route = async (w, env, op, q) => {
  const url = new URL(`https://plane/?op=${op}`);
  for (const [k, v] of Object.entries(q)) url.searchParams.set(k, String(v));
  return publishedRoutes({ op, url, env, stub: stubOf(w) });
};

const FOUNDER_IS = { kind: "founder", member: null };
/** @param {string} m */
const MEMBER_IS = (m) => ({ kind: "member", member: m });
/* each member read as reading it reads it: undefined where the value is no object or has none */
/** @param {unknown} d */
const isUndetermined = (d) => !!d && typeof d === "object" && ("kind" in d ? d.kind : undefined) === "undetermined"
  && ("member" in d ? d.member : undefined) === null
  && ("detail" in d ? d.detail : undefined) === DELIVERER_UNDETERMINED_DETAIL;
/** @param {unknown} d */
const kindOf = (d) => (d && typeof d === "object")
  ? (("kind" in d ? d.kind : undefined) === "member" ? `member:${"member" in d ? d.member : undefined}` : ("kind" in d ? d.kind : undefined))
  : `ABSENT(${JSON.stringify(d)})`;

const CASE = "CASE-2026-0001", LEGACY_CASE = "CASE-2026-0002";
const LEAD = "INQ-2026-0001", OLD_LEAD = "INQ-2026-0002";
const LOOSE = "INFO-2026-0001", OLD_LOOSE = "INFO-2026-0002";
/* The container's verify sentence: the tamper-evidence statement, then the member-pair sentence, which a case document
   that states member blocks adds (both cases here are prepared with a strength pair). */
const VERIFY = localize("public-read.worker.verify_tamper_evident", "tamper-EVIDENT, not tamper-proof: nothing here prevents a modified copy, and everything here makes one detectable by anyone holding it, without the cooperation of this team's Civicsmith. Each finding is signed on its own bytes; there is no case-level strength, because composing several findings' strengths into one letter is a claim the evidence does not support. EACH FINDING'S `edition` IS ITS OWN, on its own version chain, and is NOT this case's edition: since the artifact flip the two are separate numbers, so a member of edition 2 of this case may be at its own edition 1. `version_sha` is the version THIS CASE COMMITTED TO and must equal that finding's `bundle_sha` here; if they differ, this container was assembled over a member the case did not pin and you should not rely on it. `role` is the publisher's authored designation: only `load_bearing` members were held to the `bar` above, and a `supporting` member is part of the published work without being presented as carrying it. Where `bar` is null NO STANDARD WAS RECORDED, which is not a standard of zero — the case claims no cleared bar and says so. `attestor` is who SIGNED, and the signature proves it. `delivered_by` is who DELIVERED that signature to this team's Civicsmith — the authenticated session that performed the act, a member or its founder — and it is this team's Civicsmith's record, not covered by any signature. `undetermined` there means the delivery was not recorded; it never means the signer delivered it.")
  + localize("public-read.worker.verify_member_pair_in_document", " Each finding's `strength` and its own `edition` are stated in the CASE DOCUMENT carried above (`case_strength`, `case_roles`), under the case document's signature: publishing wrote nothing on any finding, so its own signature covers the finding as its project concluded it, and the pair is this case's reading of those bytes.");

/* One case edition's commit, as ratification makes it; `deliveredBy` omitted is a legacy commit (no deliverer). */
/** @param w the world (publication's fixture world, unstated) @param {string} caseId @param {unknown} project
 *  @param {{bundle_id: string, version_sha: unknown}[]} roster @param {string | undefined} deliveredBy */
function commitCase(w, caseId, project, roster, deliveredBy) {
  /* A /5 edition, so one signed before T28 (publication R58): its rows as its commit wrote them then. */
  const r = legacyCaseCommit(w, { case: caseId, edition: 1, project,
    completeness: { statement: "It leaves out the minutes.", author: V("iris") },
    roster, sigArmored: SIG(1), attestorKey: KEY, attestorMember: "iris", deliveredBy, at: NOW });
  assert.equal(r.ok, true, `commitCaseEdition ${caseId}: ${JSON.stringify(r).slice(0, 300)}`);
  return r;
}
/** @param w the world (publication's fixture world, unstated) @param {string} bundleId @param {string | undefined} deliveredBy */
function commitFinding(w, bundleId, deliveredBy) {
  const bundleSha = w.head(bundleId);
  const r = w.record.transact(() => w.p.commitEdition({ bundleId, bundleSha, title: `Finding ${bundleId}`,
    completeness: null, strength: null, memberCarriesBlocks: false, group: "test-group", edges: [],
    shas: [{ sha256: bundleSha, path: "bundle.md", kind: "bundle", bytes: Buffer.byteLength(w.text(bundleId)) }],
    attestorKey: KEY, attestorMember: "iris", gateVersion: "plane-gate/test", sigArmored: SIG(9),
    ...(deliveredBy !== undefined ? { deliveredBy } : {}), at: NOW }));
  assert.equal(r.ok, true, `commitEdition ${bundleId}: ${JSON.stringify(r).slice(0, 300)}`);
  return r;
}

/* The record the old suite built: iris signs everything.
   - CASE: its document delivered by the FOUNDER; its finding LEAD delivered by GUS.
   - LOOSE: a ratified bundle in no case, delivered by the FOUNDER.
   - LEGACY_CASE, its finding OLD_LEAD and a loose OLD_LOOSE: committed with NO deliverer, as before REC-128. */
function record() {
  const w = world();
  for (const m of ["iris", "gus"]) w.member(m);
  const proj = w.project("Parks", "iris");
  const env = { PUBLISHED: bucket() };
  /** @param {string} id */
  const put = (id) => env.PUBLISHED.m.set(`bio/published/${w.head(id)}`, new TextEncoder().encode(w.text(id)));
  /** @type {[string, string, string | undefined, string | undefined][]} */
  const cases = [[CASE, LEAD, "founder", V("gus")],
                 [LEGACY_CASE, OLD_LEAD, undefined, undefined]];
  for (const [caseId, lead, deliveredCase, deliveredFinding] of cases) {
    w.inquiry(lead);
    const pin = w.head(lead);
    w.prepare(caseId, 1, { format: "bio-case-document/5", project: proj, roles: [{ target: lead, version_sha: pin }],
                           strength: [{ target: lead, axis: "capture", grade: "B" }], author: "iris" });
    commitCase(w, caseId, proj, [{ bundle_id: lead, version_sha: pin }], deliveredCase);
    commitFinding(w, lead, deliveredFinding);
    put(lead);
  }
  w.doc(LOOSE);
  commitFinding(w, LOOSE, "founder");
  w.doc(OLD_LOOSE);
  commitFinding(w, OLD_LOOSE, undefined);
  return { w, env, proj };
}
/** @param w the world (publication's fixture world, unstated) @param {{PUBLISHED: Bucket}} env @param {string} caseId */
async function assemble(w, env, caseId) {
  const cs = w.p.caseEditionState(caseId, 1, "test-group");
  assert.equal(cs.complete, true);
  const out = await assembleCaseContainer({ env, stub: stubOf(w), storeName: "bio", cs, via: "test" });
  assert.match(String("manifest_sha" in out ? out.manifest_sha : undefined), /^[0-9a-f]{64}$/, `assembled ${caseId}: ${JSON.stringify(out).slice(0, 300)}`);
  return out;
}

test("R2 (deliverer) publishedList and publishedEditions name the signer and, beside it, who DELIVERED — the founder, a member, or undetermined, stated, where nothing was recorded", () => {
  const { w } = record();
  for (const list of [w.pr.publishedList(), w.read("publishedlist")]) {
    /** @param {string} id */
    const row = (id) => list.bundles.find((/** @type {ListRowRead} */ b) => b.bundle_id === id);
    assert.deepEqual(list.bundles.map((/** @type {ListRowRead} */ b) => b.bundle_id).sort(), [LOOSE, OLD_LOOSE, LEAD, OLD_LEAD].sort());
    assert.deepEqual([row(LEAD).attestor_member, row(LEAD).delivered_by], ["h_iris", MEMBER_IS("h_gus")]);
    assert.deepEqual([row(LOOSE).attestor_member, row(LOOSE).delivered_by], ["h_iris", FOUNDER_IS]);
    for (const id of [OLD_LEAD, OLD_LOOSE]) {
      assert.equal(row(id).attestor_member, "h_iris", "the signer is still named, by her handle (R41)");
      assert.ok(isUndetermined(row(id).delivered_by), `${id}: undetermined, never back-filled from iris: ${JSON.stringify(row(id).delivered_by)}`);
    }
    /* THE TABLE: no determined deliverer equals its signer */
    assert.deepEqual(list.bundles.filter((/** @type {ListRowRead} */ b) => kindOf(b.delivered_by) === `member:${b.attestor_member}`).map((/** @type {ListRowRead} */ b) => b.bundle_id), []);
  }
  for (const [id, want] of [[LEAD, "member:h_gus"], [LOOSE, "founder"], [OLD_LEAD, "undetermined"], [OLD_LOOSE, "undetermined"]]) {
    for (const eds of [w.pr.publishedEditions(id), w.read("publishededitions", { id })]) {
      assert.equal(eds.ok, true);
      assert.deepEqual(eds.editions.map((/** @type {EditionRead} */ e) => [e.edition, e.attestor_member, kindOf(e.delivered_by)]), [[1, "h_iris", want]]);
      if (want === "undetermined") assert.ok(isUndetermined(eds.editions[0].delivered_by));
    }
  }
});

test("R3 (deliverer) publishedCase states who delivered its case document and each finding, and the manifest it serves says the same; a loose edition and the legacy rows likewise, undetermined never read off the signer", async () => {
  const { w, env } = record();
  const out = await assemble(w, env, CASE);
  const legacyOut = await assemble(w, env, LEGACY_CASE);
  for (const pc of [w.pr.publishedCase({ caseId: CASE }), w.pr.publishedCase({ id: LEAD }), w.read("publishedcase", { id: CASE })]) {
    assert.equal(pc.ok, true);
    const f = pc.findings[0];
    /* R41 (3): the answer names each member by her handle (the fixture's `h_<id>`); the manifest it serves is the stored
       bytes, hash-pinned, and says what it was signed with */
    assert.deepEqual([f.bundle_id, f.attestor.member, f.delivered_by], [LEAD, "h_iris", MEMBER_IS("h_gus")]);
    assert.deepEqual([pc.document.attestor.member, pc.document.delivered_by], ["h_iris", FOUNDER_IS]);
    /* the manifest it serves beside the findings: the case document's deliverer is read there, the finding's too */
    assert.equal(pc.manifest_sha, "manifest_sha" in out ? out.manifest_sha : undefined);
    assert.deepEqual([pc.manifest.case_document.attestor.member, pc.manifest.case_document.delivered_by], ["iris", FOUNDER_IS]);
    assert.deepEqual([pc.manifest.findings[0].attestor.member, pc.manifest.findings[0].delivered_by], ["iris", MEMBER_IS("gus")]);
  }
  /* the loose edition: in no case, delivered by the founder */
  const loose = w.pr.publishedCase({ id: LOOSE });
  assert.deepEqual([loose.ok, loose.caseId, loose.findings[0].attestor.member, loose.findings[0].delivered_by],
                   [true, null, "h_iris", FOUNDER_IS]);
  /* the legacy rows: signer named, deliverer undetermined, on the finding, the document and the served manifest */
  const lc = w.pr.publishedCase({ caseId: LEGACY_CASE });
  assert.equal(lc.manifest_sha, "manifest_sha" in legacyOut ? legacyOut.manifest_sha : undefined);
  for (const [who, d, named] of [["finding", lc.findings[0], "h_iris"], ["document", lc.document, "h_iris"],
                                 ["manifest document", lc.manifest.case_document, "iris"], ["manifest finding", lc.manifest.findings[0], "iris"]]) {
    assert.equal(d.attestor.member, named, `${who}: the signer is still named`);
    assert.ok(isUndetermined(d.delivered_by), `${who}: undetermined, not iris: ${JSON.stringify(d.delivered_by)}`);
  }
  const oldLoose = w.pr.publishedCase({ id: OLD_LOOSE });
  assert.equal(oldLoose.findings[0].attestor.member, "h_iris");
  assert.ok(isUndetermined(oldLoose.findings[0].delivered_by));
  /* the Worker's public case read relays the same */
  const r = /** @type {WorkerCaseRead} */ (await (await route(w, env, "publishedcase", { id: CASE })).json());
  assert.deepEqual([kindOf(firstOf(r.findings, "the Worker's publishedcase").delivered_by), kindOf(r.manifest.case_document.delivered_by)], ["member:h_gus", "founder"]);
});

test("R6 (deliverer) the container a stranger holds carries delivered_by beside every attestor, and its verify sentence says which field the signature covers and which is this group's Civicsmith's record (T34-87, DEC-149: no \"this instance\")", async () => {
  const { w, env } = record();
  /** @param {unknown} sha256 */
  const readManifest = async (sha256) => {
    const zr = await route(w, env, "publishedbytes", { sha256, format: "zip" });
    assert.equal(zr.status, 200);
    const zip = new Uint8Array(await zr.arrayBuffer());
    const zc = await readContainer(zip);
    assert.equal(zc.ok, true);
    const part = await readPart(zip, zc, "MANIFEST.json");
    return /** @type {ManifestRead} */ (JSON.parse(new TextDecoder().decode("bytes" in part ? part.bytes : undefined)));
  };
  const assembled = await assemble(w, env, CASE);
  const man = await readManifest("manifest_sha" in assembled ? assembled.manifest_sha : undefined);
  assert.deepEqual([man.format, man.case_document.attestor.member, kindOf(man.case_document.delivered_by),
                    firstOf(man.findings, "the manifest").attestor.member, kindOf(firstOf(man.findings, "the manifest").delivered_by)],
                   ["bio-case-container/6", "iris", "founder", "iris", "member:gus"]);
  assert.equal(typeof man.verify, "string");
  /* T34-87 (DEC-149; K1821): the voice for a reader with no credential, at worker.mjs' three rows of this sentence */
  assert.equal(man.verify, VERIFY);
  assert.doesNotMatch(man.verify, /this instance|the instance's|this copy|this plane/i);
  const legacyAssembled = await assemble(w, env, LEGACY_CASE);
  const legacy = await readManifest("manifest_sha" in legacyAssembled ? legacyAssembled.manifest_sha : undefined);
  assert.equal(legacy.format, "bio-case-container/6");
  for (const d of [legacy.case_document, firstOf(legacy.findings, "the legacy manifest")]) {
    assert.equal(d.attestor.member, "iris");
    assert.ok(isUndetermined(d.delivered_by), `the legacy container states undetermined: ${JSON.stringify(d.delivered_by)}`);
  }
  assert.equal(legacy.verify, VERIFY);
});
