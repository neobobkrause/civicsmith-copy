/* ratification R4: `op=ratify` at the control plane (`ratifyOp`, the Worker half), in its order of refusals; R5's
   refusals relayed; R6: after the commit every part is copied to the published store by hash, the case container is
   assembled when the last member lands, and the reuse report is carried; R16: a `name` edge turns `serve` when its
   target is published (publication R35), and a reference held privately for a published finding does (R5; N256). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, plane, newKey, signBundle, cleanInfoMd, sha, V, SILENT } from "./fixture.mjs";
import { ratifyOp } from "../../../src/ratification/ops.mjs";
import { publishedGraphEdges } from "../../../src/publication/index.mjs";
import { publicReadOf } from "../../../src/public-read/index.mjs";
import { RATIFY_MACHINE_FENCE_CHECKS as FENCE, RATIFY_TESTIMONY_CHECKS as TESTIMONY,
         RATIFY_ATTRIBUTION_CHECKS as ATTRIBUTION, RATIFY_SCOPE_CHECKS as SCOPE } from "../../../src/ratification/index.mjs";
/** @import { FindingCommitArgs, EditionCommitArgs, PublishResult } from "../../../src/ratification/index.mjs" */
/** @import { CheckRow } from "../../../src/ratification/checks.mjs" */
/** @import { AssembleArgs } from "../../../src/ratification/finding.mjs" */
/** @import { GateFinding } from "../../../src/gate.mjs" */
/** @import { DoorCall, PlaneReply, PlaneOptions } from "./fixture.mjs" */
/** @import { InlineFile, BlobFile, ImageBlob } from "../../../src/record-core/index.mjs" */
/** A provider's answer, or a value past its stated kind, read as it is: its kind left unstated until the provider takes what this file
 *  reads (ARCH, PR 2039: a conversion leaves unstated what a provider cannot yet take). Here also the fixture's
 *  recording publication, which public-read states as publication's class `Publication` (private members, which no stand-in
 *  can be stated as). @param v */
const unstated = (v) => v;

/** The act's answer as these tests read it (this module's own op). @typedef {{ok?: unknown, reason?: unknown, check?: unknown,
 *  translation?: unknown, tokenClass?: unknown, findings?: GateFinding[], op?: unknown, bundleId?: unknown,
 *  bundleSha?: unknown, edition?: unknown, existed?: unknown, attestor?: unknown, published?: {parts?: unknown},
 *  case?: object, container?: {manifest_sha?: unknown}, reuse?: {reused_parts?: unknown, unavailable?: unknown,
 *  outcomes?: {verdict?: unknown}[], reason?: unknown, op?: unknown}}} ActRead */
/** `publish`'s answer as these tests read it. @typedef {{ok?: unknown, namesServed?: unknown, heldLinked?: unknown,
 *  existed?: unknown}} PublishRead */
/** One step of the order: the refusal, its status, its check and row where it has one, and what relaxes it.
 *  @typedef {[string, number, string | null, CheckRow | null, () => void]} Step */
/** What this module sent the reuse verdicts' op, as the stand-in kept it. @typedef {{bundleId?: unknown, verdicts: unknown[]}} SentVerdicts */

/** the value the test reads next, which it requires to be there @template T @param {T | undefined | null} v @returns {T} */
const present = (v) => { assert.ok(v !== undefined && v !== null, "the value read is there"); return v; };
/** The act's reply, its answer read as this module's own op writes it (its own channel), from the reply the stand-in
 *  plane's `json` built. @param {PlaneReply} res @returns {{status: number, body: ActRead}} */
const replyOf = (res) => ({ status: res.status, body: /** @type {ActRead} this module's own answer */ (res.body) });
/** `publish`'s answer, which the test requires to be one. @param {PublishResult} r @returns {PublishRead} */
const answered = (r) => present(r);
/** What this module handed public-read's assembly, as the plane kept it. @param {unknown} a */
const assembledOf = (a) => /** @type {AssembleArgs} what this module handed public-read's assembly */ (a);
/** The arguments this module handed publication's `commitEdition` first, as the world recorded them (this module's own
 *  EditionCommitArgs). @param {readonly DoorCall[]} calls @returns {EditionCommitArgs} */
const firstCommit = (calls) => {
  const c = calls.find((x) => x[0] === "commitEdition");
  if (!c) return assert.fail("no commitEdition call");
  return /** @type {EditionCommitArgs} what this module handed publication */ (c[1]);
};
/** An image's file the test requires to be text. @param {string | ImageBlob | undefined} v @returns {string} */
const textOf = (v) => (typeof v === "string" ? v : assert.fail("the image holds the file as text"));
/** A hash entry's `bytes`, read as it is. @param {unknown} v */
const bytesOf = (v) => (typeof v === "object" && v !== null && "bytes" in v ? v.bytes : undefined);

const DOC = "INFO-2026-0001-report", Q = "INQ-2026-0001-finding";
/** A file the test requires to be held inline: its text. @param {InlineFile | BlobFile | null} f @returns {string} */
const inlineText = (f) => { if (!f || !("text" in f)) return assert.fail("the file is held inline"); return f.text; };
/** @type {WeakMap<object, string>} */
const SIGNED = new WeakMap();

async function setup() {
  const w = world();
  const key = await newKey(), other = await newKey();
  w.member("alice", { signer: key }); w.member("bo"); w.member("eve");
  const P = w.project("Team", "alice", { joined: ["bo"] });
  w.promote(DOC, cleanInfoMd(DOC), "information");
  w.pub.resting.set(DOC, [{ case_id: "CASE-2026-0001", finding: Q, project: P }]);
  const sha = present(w.sha(DOC));
  const sig = await signBundle(key, DOC, sha);
  SIGNED.set(w, sig);
  /** @param {unknown} [body] @param {PlaneOptions} [o] */
  const run = async (body = { bundleId: DOC, expectedSha: sha, sig }, o = {}) => {
    const p = plane(w, o);
    const res = replyOf(await ratifyOp(p.request(body), unstated(p.stub), p.ctx));
    return { ...res, p };
  };
  return { w, P, key, other, sha, sig, run };
}

test("R4: a machine credential is refused C-32.12 before the payload is read; any caller not arriving through a member's session C-32.14", async () => {
  const { run } = await setup();
  const m = await run("x", { aiCred: { tokenId: "t1" }, cls: "ai" });
  assert.deepEqual([m.status, m.body.reason, m.body.check, m.body.translation], [403, "MACHINE_CANNOT_RATIFY", "C-32.12",
    FENCE.MACHINE_CANNOT_RATIFY.translation]);
  const o = await run("x", { viaSession: false, cls: "admin" });
  assert.deepEqual([o.status, o.body.reason, o.body.check, o.body.tokenClass], [403, "OPERATOR_TOKEN_CANNOT_RATIFY", "C-32.14", "admin"]);
  assert.deepEqual([m.p.fetched, o.p.fetched], [[], []]);
});

test("R4: MALFORMED without bundleId, expectedSha and a signature", async () => {
  const { run, sha, sig } = await setup();
  for (const body of ["x", {}, { bundleId: DOC, sig }, { expectedSha: sha, sig }, { bundleId: DOC, expectedSha: sha, sig: 1 }])
    assert.deepEqual([(await run(body)).status, (await run(body)).body.reason], [400, "MALFORMED"], JSON.stringify(body));
});

test("R4, R7: a bundle the caller cannot see answers exactly as one never minted, read for the session's viewer", async () => {
  const { run, P, sig } = await setup();
  const hidden = await run({ bundleId: P, expectedSha: "a".repeat(64), sig }, { session: { role: "member:eve" }, viewer: V("eve") });
  const absent = await run({ bundleId: "PROJ-2026-0404-x", expectedSha: "a".repeat(64), sig }, { session: { role: "member:eve" }, viewer: V("eve") });
  assert.equal(hidden.status, 404);
  assert.equal(JSON.stringify(hidden.body).replace(P, "X"), JSON.stringify(absent.body).replace("PROJ-2026-0404-x", "X"));
});

test("R4: in order — C-58.1, C-53.10, C-53.11, C-92.12, RATIFY_STALE, NO_SIGNERS, SIG_<reason>, GATE_REFUSED", async () => {
  const { w, P, run, sha, sig, other } = await setup();
  const proj = await run({ bundleId: P, expectedSha: w.sha(P), sig });
  assert.deepEqual([proj.status, proj.body.reason, proj.body.check, proj.body.translation],
    [409, "RATIFY_PROJECT_BUNDLE", "C-58.1", SCOPE.RATIFY_PROJECT_BUNDLE.translation]);
  const legacy = new Set([DOC, "INFO-2026-0007-obs"]);
  w.caseTensions.observationsNamingAuthor = (ids) => /** @type {string[]} the bundle ids this module asks about */ (ids).filter((x) => legacy.has(x));
  w.bv.reach = { self: [DOC], via: [{ finding: DOC, observation: "INFO-2026-0007-obs" }] };
  w.st.sql.exec(`UPDATE signers SET status='revoked'`);
  /** @type {{bundleId: string, expectedSha: string, sig: string | null}} */
  const body = { bundleId: DOC, expectedSha: "f".repeat(64), sig };
  /** @type {Step[]} */
  const steps = [
    ["TESTIMONY_UNPUBLISHABLE", 409, "C-53.10", TESTIMONY.TESTIMONY_UNPUBLISHABLE, () => { legacy.delete(DOC); }],
    ["TESTIMONY_CITED_UNPUBLISHABLE", 409, "C-53.11", TESTIMONY.TESTIMONY_CITED_UNPUBLISHABLE, () => { legacy.clear(); }],
    ["ATTRIBUTION_UNSTATED", 409, "C-92.12", ATTRIBUTION.ATTRIBUTION_UNSTATED, () => { w.caseTensions.attributionStatedFor = () => true; }],
    ["RATIFY_STALE", 409, null, null, () => { body.expectedSha = sha; }],
    ["NO_SIGNERS", 409, null, null, () => { w.st.sql.exec(`UPDATE signers SET status='active'`); body.sig = null; }],
  ];
  for (const [reason, status, check, row, relax] of steps) {
    const r = await run(body);
    assert.deepEqual([r.status, r.body.reason], [status, reason], reason);
    if (check) assert.deepEqual([r.body.check, r.body.translation], [check, present(row).translation], reason);
    relax();
  }
  const bad = await run({ ...body, sig: await signBundle(other, DOC, sha) });
  assert.deepEqual([bad.status, bad.body.reason], [403, "SIG_UNKNOWN_KEY"]);
  w.ops.image = () => ({ "bundle.md": "no front matter" });
  const gate = await run({ ...body, sig });
  assert.deepEqual([gate.status, gate.body.reason], [409, "GATE_REFUSED"]);
  assert.ok(present(gate.body.findings).length > 0);
  assert.equal(w.count("published_bundles"), 0, "nothing crossed");
});

test("R4, R9: the gate joins C-2.8's case-member arm over the same image", async () => {
  const { w, run } = await setup();
  w.ops.image = (url) => {
    const img = present(w.record.readImage(present(url.searchParams.get("id"))));
    img["bundle.md"] = textOf(img["bundle.md"]).replace("criticality: supporting",
      "criticality: supporting\nedition: 0\npublished_strength:\n  - axis: capture\n    state: unrated\n    grade: null\n  - axis: connection\n    state: unrated\n    grade: null");
    return img;
  };
  const r = await run();
  assert.equal(r.body.reason, "GATE_REFUSED");
  assert.ok(present(r.body.findings).some((x) => x.check === "C-2.8" && /integer edition/.test(x.detail)), JSON.stringify(r.body.findings).slice(0, 500));
});

test("R4, R17 (N417): the gate is promotion.runGate on the store's host, so a grammar registered with its record reaches it, and a bundle it refuses is GATE_REFUSED with its finding; without it the same bundle crosses", async () => {
  const clean = await setup();
  assert.equal((await clean.run()).status, 200, "the negative control: no grammar registered, the bundle crosses");
  const { w, run } = await setup();
  /** @type {unknown[]} */
  const asked = [];
  assert.equal(w.record.registerGrammar("test-grammar", { ids: ["C-990.1"], arm: async (ctx, found) => {
    asked.push(ctx.folderName);
    found.push({ check: "C-990.1", severity: "error", message: "the registered grammar refuses this bundle" });
  } }).ok, true);
  const r = await run();
  assert.deepEqual([r.status, r.body.reason], [409, "GATE_REFUSED"]);
  assert.ok(present(r.body.findings).some((f) => f.check === "C-990.1"), JSON.stringify(r.body.findings).slice(0, 400));
  assert.deepEqual(asked, [DOC], "the grammar judged the bundle being ratified");
  assert.ok(r.p.fetched.includes("ratifygate"), "through the store half's gate");
  assert.equal(w.count("published_bundles"), 0, "nothing crossed");
});

test("R4, R6 (N417, D-556): a whole-hash row the evidence store holds only as the parts the bundle's record names passes the gate when every part is held and verifies, and crosses as its parts; a missing part is PLANE_PART_MISSING", async () => {
  const enc = (/** @type {string} */ s) => new TextEncoder().encode(s);
  const parts = ["part one", "part two"].map((t, i) => ({ file: `snapshots/a.pdf.part${i + 1}`, sha256: sha(t), bytes: t.length, t }));
  const whole = "d".repeat(64);
  for (const held of [true, false]) {
    const { w } = await setup();
    w.registers.set(DOC, unstated([{ capture_sha: whole, path: "snapshots/a.pdf", bytes: 16, authored: 0 }]));
    w.holds.set(whole, { ok: true, sha: whole, asked: true, registered: true, acquired: true,
                         parts: { state: "named", parts: parts.map(({ t, ...p }) => p) } });
    for (const p of held ? parts : parts.slice(0, 1)) w.evidence.set(`bio/captures/${p.sha256}`, enc(p.t));
    const p0 = plane(w);
    for (const p of parts) p0.captures.set(`s/captures/${p.sha256}`, enc(p.t));
    const res = replyOf(await ratifyOp(p0.request({ bundleId: DOC, expectedSha: w.sha(DOC), sig: SIGNED.get(w) }), unstated(p0.stub), p0.ctx));
    if (held) {
      assert.equal(res.status, 200, JSON.stringify(res.body).slice(0, 400));
      assert.deepEqual(present(res.body.published).parts, { parts: 2, verified: 2 });
      for (const p of parts) assert.ok(p0.published.has(`s/published/${p.sha256}`), `part ${p.file} crossed`);
      assert.ok(!p0.published.has(`s/published/${whole}`), "nothing under the whole's hash");
    } else {
      assert.deepEqual([res.status, res.body.reason], [409, "GATE_REFUSED"]);
      assert.deepEqual(present(res.body.findings).filter((f) => f.check.startsWith("PLANE_")).map((f) => f.check), ["PLANE_PART_MISSING"]);
    }
  }
});

test("R5 through R4: the store half's scope refusals are relayed at 409; a store that does not answer before the commit refuses the act", async () => {
  const { w, run } = await setup();
  w.pub.resting.delete(DOC);
  const r = await run();
  assert.deepEqual([r.status, r.body.reason, r.body.check], [409, "RATIFY_NOT_EVIDENCE_OF_A_RATIFIED_CASE", "C-58.3"]);
  /** @type {[string, string][]} */
  const relays = [["gatefacts", "gatefacts"], ["image", "image"], ["list", "list"], ["publish", "publish"]];
  for (const [op, name] of relays) {
    w.ops = { [op]: () => SILENT };
    const s = await run();
    assert.deepEqual([s.status, s.body.op], [502, `ratify/${name}`], op);
  }
});

test("R4, R6: an owner's signature crosses; every part is copied to the published store by hash, once; a retry is idempotent", async () => {
  const { w, run, sha } = await setup();
  const r = await run(undefined, { session: { role: "member:bo" }, viewer: V("bo") });
  assert.equal(r.status, 200, JSON.stringify(r.body).slice(0, 500));
  assert.deepEqual([r.body.bundleId, r.body.bundleSha, r.body.edition, r.body.existed, r.body.attestor],
    [DOC, sha, 1, false, "alice"]);
  assert.deepEqual(r.body.published, { shas: 1, copied: 1, alreadyPresent: 0, r2: "ok" });
  assert.equal(new TextDecoder().decode(r.p.published.get(`s/published/${sha}`)), inlineText(w.record.readFile(DOC, "bundle.md")));
  const a = firstCommit(w.calls);
  assert.deepEqual([a.attestorMember, a.deliveredBy, a.shas], ["alice", V("bo"), [{ sha256: sha, path: "bundle.md", kind: "bundle", bytes: bytesOf(a.shas[0]) }]]);
  assert.equal("edition" in a, false, "an information bundle names no edition");
  const p = r.p;
  const retry = replyOf(await ratifyOp(p.request({ bundleId: DOC, expectedSha: sha, sig: SIGNED.get(w) }), unstated(p.stub), p.ctx));
  assert.deepEqual(retry.body.published, { shas: 1, copied: 0, alreadyPresent: 1, r2: "ok" }, "an existing key is immutable and skipped");
  assert.deepEqual([retry.status, retry.body.existed], [200, true]);
  assert.equal(w.count("published_bundles"), 1);
});

test("R6: when the last member of a case edition lands its container is assembled once; an assembled one is named, not rebuilt", async () => {
  const { w, run } = await setup();
  const cs = { case_id: "CASE-2026-0001", edition: 1, complete: true, manifest_sha: null, awaiting: [], findings: [{ bundle_id: DOC }] };
  w.publication.commitEdition = () => ({ ok: true, existed: false, edition: 1, caseId: "CASE-2026-0001", case: cs });
  const r = await run();
  assert.deepEqual([r.p.assembled.length, assembledOf(r.p.assembled[0]).via, assembledOf(r.p.assembled[0]).cs], [1, "ratify", cs]);
  assert.deepEqual(r.body.case, { edition: 1, complete: true, awaiting: [], findings: [DOC], detail: null });
  assert.equal("opened" in present(r.body.case), false);
  const several = [{ ...cs, case_id: "CASE-2026-0002" }, { ...cs, case_id: "CASE-2026-0003", manifest_sha: "x".repeat(64) }];
  w.publication.commitEdition = () => ({ ok: true, existed: false, edition: 1, containerCases: several });
  const s = await run();
  assert.deepEqual(s.p.assembled.map((a) => assembledOf(a).cs.case_id), ["CASE-2026-0002"]);
  w.publication.commitEdition = () => ({ ok: true, existed: true, edition: 1, caseId: "CASE-2026-0001",
                                         case: { ...cs, manifest_sha: "y".repeat(64) } });
  const done = await run();
  assert.deepEqual([done.p.assembled.length, present(done.body.container).manifest_sha], [0, "y".repeat(64)]);
});

test("R6: every reused part carries an outcome in the answer and in the record; a store silence after the commit is stated, never a refusal", async () => {
  const { w, run } = await setup();
  const part = { address: "ftp://example.org/a", primary_sha: "p".repeat(64), host: "example.org",
                 address_norm: "example.org/a", reused_sha: "r".repeat(64) };
  /** @type {SentVerdicts[]} */
  const recorded = [];
  w.ops.reusedparts = () => ({ parts: [part] });
  w.ops.recordreuseverdicts = (url, body) => { recorded.push(/** @type {SentVerdicts} what this module sent */ (body)); return { ok: true }; };
  const r = await run();
  const reuse = present(r.body.reuse);
  assert.deepEqual([reuse.reused_parts, reuse.unavailable, present(present(reuse.outcomes)[0]).verdict], [1, 1, "unavailable"]);
  assert.deepEqual(recorded.map((b) => [b.bundleId, b.verdicts.length]), [[DOC, 1]]);
  w.ops.reusedparts = () => SILENT;
  const s = await run();
  assert.deepEqual([s.status, s.body.ok, present(s.body.reuse).reason, present(s.body.reuse).op], [200, true, "STORE_SILENT", "ratify/reusedparts"]);
});

test("R16: publishing a target turns a `name` edge to it from a published finding into `serve`, through publication R35 in the same commit", () => {
  const w = world();
  for (const m of ["alice"]) w.member(m);
  const P = w.project("Team", "alice");
  w.inquiry(Q); w.info(DOC);
  w.pub.pins.set(`${Q}@${w.sha(Q)}`, [{ case_id: "CASE-2026-0001", edition: 1 }]);
  w.st.sql.exec(`INSERT INTO cases (case_id, project_id, opened) VALUES ('CASE-2026-0001', ?, 't')`, P);
  w.pub.resting.set(DOC, [{ case_id: "CASE-2026-0001", finding: Q, project: P }]);
  /** @param {string} id @param {unknown} edges @returns {FindingCommitArgs} */
  const args = (id, edges) => ({ bundleId: id, bundleSha: present(w.sha(id)), attestorKey: "K", attestorMember: "alice", gateVersion: "g",
    sigArmored: "s", shas: [{ sha256: w.sha(id), path: "bundle.md", kind: "bundle", bytes: 1 }], edges, deliveredBy: V("alice") });
  const edges = [{ to: DOC, kind: "cites", disclosure: "name" }, { to: DOC, kind: "division_parent", disclosure: "name" }];
  assert.equal(answered(w.r.publish(args(Q, edges))).ok, true);
  const before = w.st.sql.exec(`SELECT kind, disclosure FROM published_edges WHERE from_bundle=? ORDER BY kind`, Q);
  assert.deepEqual(before, [{ kind: "cites", disclosure: "name" }, { kind: "division_parent", disclosure: "name" }]);
  const r = answered(w.r.publish(args(DOC, [])));
  assert.deepEqual([r.ok, r.namesServed], [true, 1]);
  assert.deepEqual(w.st.sql.exec(`SELECT kind, disclosure FROM published_edges WHERE from_bundle=? ORDER BY kind`, Q),
    [{ kind: "cites", disclosure: "serve" }, { kind: "division_parent", disclosure: "name" }],
    "a division's disclosure is name-only by kind and never turns; nothing else in either edition changed");
});

/* N256 (K283): a finding's reference to evidence not yet published. The edges are what the Worker hands the commit, the
   one classification `publishedGraphEdges` makes of the signed bytes; the finding's bytes cite DOC and a divided parent. */
function heldWorld() {
  const w = world();
  w.member("alice");
  const P = w.project("Team", "alice");
  w.inquiry(Q, { extra: ["division_parent: INQ-2026-0000-parent"] }); w.info(DOC);
  w.pub.pins.set(`${Q}@${w.sha(Q)}`, [{ case_id: "CASE-2026-0001", edition: 1 }]);
  w.st.sql.exec(`INSERT INTO cases (case_id, project_id, opened) VALUES ('CASE-2026-0001', ?, 't')`, P);
  w.pub.resting.set(DOC, [{ case_id: "CASE-2026-0001", finding: Q, project: P }]);
  /** @param {string} id @param {unknown} edges @returns {FindingCommitArgs} */
  const args = (id, edges) => ({ bundleId: id, bundleSha: present(w.sha(id)), attestorKey: "K", attestorMember: "alice", gateVersion: "g",
    sigArmored: "s", shas: [{ sha256: w.sha(id), path: "bundle.md", kind: "bundle", bytes: 1 }], edges, deliveredBy: V("alice") });
  const edges = publishedGraphEdges({ references: [{ target: DOC, rel: "cites" }], division_parent: "INQ-2026-0000-parent" });
  return { w, args, edges };
}

test("R5: a finding's reference to a target not yet published never enters the published graph: its id is not published", () => {
  const { w, args, edges } = heldWorld();
  assert.deepEqual(edges.map((e) => [e.to, e.disclosure]), [[DOC, "serve"], ["INQ-2026-0000-parent", "name"]]);
  const r = answered(w.r.publish(args(Q, edges)));
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 400));
  assert.deepEqual(w.st.sql.exec(`SELECT to_bundle, kind, disclosure FROM published_edges WHERE from_bundle=?`, Q),
    [{ to_bundle: "INQ-2026-0000-parent", kind: "division_parent", disclosure: "name" }]);
  /* the public reads are public-read's (its R4, R2; K651) */
  const pr = publicReadOf(w.host, { storage: w.st, publication: unstated(w.publication) });
  assert.doesNotMatch(JSON.stringify([pr.publishedManifest(), pr.publishedList(), pr.publishedEditions(Q)]), new RegExp(DOC));
});

test("R16, R5: the reference held for a published finding becomes a `serve` edge when its target is published; nothing else in either edition changes", () => {
  const { w, args, edges } = heldWorld();
  assert.equal(answered(w.r.publish(args(Q, edges))).ok, true);
  const q1 = w.row(`SELECT * FROM published_bundles WHERE bundle_id=?`, Q);
  const r = answered(w.r.publish(args(DOC, [])));
  assert.deepEqual([r.ok, r.heldLinked], [true, 1]);
  assert.deepEqual(w.st.sql.exec(`SELECT to_bundle, kind, disclosure FROM published_edges WHERE from_bundle=? ORDER BY kind`, Q),
    [{ to_bundle: DOC, kind: "cites", disclosure: "serve" },
     { to_bundle: "INQ-2026-0000-parent", kind: "division_parent", disclosure: "name" }]);
  assert.deepEqual(w.row(`SELECT * FROM published_bundles WHERE bundle_id=?`, Q), q1, "the finding's edition is unchanged");
  assert.deepEqual(w.st.sql.exec(`SELECT to_bundle FROM published_edges WHERE from_bundle=?`, DOC), [], "the target's edition gains nothing");
  assert.equal(answered(w.r.publish(args(DOC, []))).existed, true, "a retry turns nothing twice");
  assert.equal(w.count("published_edges"), 2);
});

test("R15: no place is named in either ceremony's answers", async () => {
  const { w, P, run, sig } = await setup();
  /** @type {unknown[]} */
  const said = [];
  said.push((await run("x", { aiCred: { tokenId: "t" }, cls: "ai" })).body, (await run("x", { viaSession: false, cls: "admin" })).body,
            (await run({ bundleId: P, expectedSha: w.sha(P), sig })).body, (await run()).body);
  w.pub.resting.delete(DOC);
  said.push((await run()).body, w.r.publish({ bundleId: Q, bundleSha: "a".repeat(64), attestorKey: "k", gateVersion: "g",
                                              sigArmored: "s", shas: [] }));
  assert.doesNotMatch(JSON.stringify(said), /oakland|alameda|california|berkeley/i);
});
